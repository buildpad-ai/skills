# Files on a reply, and pictures in the thread

Two directions. **In:** a reply from Cockpit carries up to 3 files, which the app checks and stores as its own attachments. **Out:** pictures in the thread (screenshots, attachments, pictures in a comment) need addresses Cockpit can show without the app's session.

## Files on a reply (in)

Pigeon relays each file inside the request: `{ name, type, data }`, `data` in base64, at most 3 files and 4 MB together (`ATTACH_FILES_MAX`, `RELAY_FILE_BYTES` from `@xtremax/pigeon/thread`). Pigeon checks the count, the size, the name's length and that `data` is base64; the app checks all of it again and everything else (the type, the bytes), exactly as its own upload does.

What to offer, in `attach` of the live thread:

```ts
import { ATTACH_FILES_MAX, RELAY_FILE_BYTES } from '@xtremax/pigeon/thread';

attach: { maxFiles: ATTACH_FILES_MAX, maxBytes: RELAY_FILE_BYTES, accept: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] }
```

`accept` is what the app's own reply box takes, as media types or extensions. Leave `attach` out when the app cannot store files now (no file store configured) or the person may not reply.

The order, which both apps follow:

1. **Repeat first.** If this `actionId` already made a comment, answer as a repeat and store nothing (`adapter.instructions.md`).
2. **Check every file before storing any.** Count, total size after decoding (`toBytes(file)`), a name of 1 to 200 characters, a type in `accept`, valid base64, and **the bytes**: that a `.png` is a PNG, using the app's own check (the same check the app's upload route runs). One file that fails refuses the whole reply as `invalid_input`, and nothing is stored.
3. **Store them** the way the app's own upload stores them: the same store, the same folder or tag tying them to the thread, as the person or attributed to them.
4. **Write the comment** with them.
5. **Take back** what was stored when the comment was not written, or when another copy of the same action wrote it first. Best effort; log a failure with ids only.

```ts
import { ATTACH_FILES_MAX, RELAY_FILE_BYTES, toBytes, type RelayFile, type ThreadRefusal } from '@xtremax/pigeon/thread';

/** Whether a file matches the offer's `accept`: a media type (`image/png`), a family (`image/*`) or an extension (`.pdf`). */
function accepted(f: RelayFile, accept: readonly string[]): boolean {
  const type = f.type.toLowerCase();
  const name = f.name.toLowerCase();
  return accept.some((a) => (a.startsWith('.') ? name.endsWith(a.toLowerCase()) : a.endsWith('/*') ? type.startsWith(a.slice(0, -1)) : type === a.toLowerCase()));
}

async function checkAll(files: RelayFile[], accept: readonly string[]): Promise<File[] | ThreadRefusal> {
  if (files.length > ATTACH_FILES_MAX) return { refused: 'invalid_input' };
  let total = 0;
  const out: File[] = [];
  for (const f of files) {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(f.data) || f.name.length < 1 || f.name.length > 200) return { refused: 'invalid_input' };
    const bytes = toBytes(f);
    total += bytes.byteLength;
    if (total > RELAY_FILE_BYTES || !accepted(f, accept)) return { refused: 'invalid_input' };
    const checked = await inspectUpload(new File([bytes], f.name, { type: f.type })); // the app's own check of the bytes
    if (checked.error) return { refused: 'invalid_input' };
    out.push(checked.file);
  }
  return out;
}
```

A reply with files may take Pigeon **20 seconds** (10 without). Store the files one after another, not in a retry loop.

## Pictures in the thread (out)

Every `link` in a detail must be an absolute `https://` address that works **without the app's session**, or Cockpit shows a broken picture. A file other than a picture may point at the thread's page in the app instead (`type: 'file'`, `link` the thread's link); the person opens it there.

For pictures, sign a link the app serves to anyone who holds it:

- **Sign** an HMAC-SHA256 over the owner, the file and the expiry, under a secret of its own (for example `COMMENT_IMAGE_LINK_SECRET`, at least 32 characters, never the service token). Give the link **7 days**. The route that serves it checks the signature with a constant-time compare and refuses a link whose expiry is further ahead than any link is given. Without the secret nothing is signed and the detail carries no picture links. It is about 70 lines.
- **Do not** sign links that never expire, or sign them with the service account's key: a leaked link would work for ever, and the key that signs it is also a data credential.

The rules that make a bearer link acceptable:

- Sign a picture only while building a detail **for a person who may see it now**, and only pictures of comments they may see.
- Never list signed links anywhere else, and never log them.
- Bind the signature to everything in the path (owner, file, expiry) and a fixed purpose string, so a link cannot be turned into another.
- A copy sent with a notification keeps its links for the link's lifetime; after that Cockpit's live read signs new ones. Seven days covers a notification that is read late.

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const sign = (key: string, owner: string, file: string, expires: string) =>
  createHmac('sha256', key).update(`myapp-comment-picture\n${owner}\n${file}\n${expires}`).digest('base64url');

export function signedPictureLink(owner: string, file: string, now = new Date()): string | null {
  const key = process.env.COMMENT_IMAGE_LINK_SECRET?.trim();
  if (!key || key.length < 32) return null;
  const expires = String(Math.floor((now.getTime() + LIFETIME_MS) / 1000));
  return `${publicOrigin()}/api/pictures/signed/${owner}/${file}?e=${expires}&s=${sign(key, owner, file, expires)}`;
}
```

The serving route (for example `app/api/<pictures>/signed/[owner]/[file]/route.ts`) checks the parts against strict patterns and compares the signature with `timingSafeEqual`. Anything invalid is `404` with `Cache-Control: no-store`. An expired link redirects to the picture's ordinary address, which asks for the app's session, so a person who can still see it in the app still gets it. A valid one is sent with its own content type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox` and `Cache-Control: private, max-age=3600`.

Set the secret on every deployment (on AWS Amplify also echo it into `.env.production` in `amplify.yml`, as the other server variables), and do it **before** deploying the code that signs: until then threads simply show without pictures.
