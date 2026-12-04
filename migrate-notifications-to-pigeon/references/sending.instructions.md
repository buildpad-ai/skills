# Sending: the template, the link, the tags, one row, the outbox, the push route

Everything that turns a row of the app's own notifications table into a notification in Pigeon. The code is written against `@xtremax/pigeon` 0.7.0. Names such as `notifications`, `subject_id` and `myapp` stand for the app's own.

## Contents

- The row this code expects
- The template (made by an operator)
- The link: how the app finds its row again
- Tags
- `sendNotification`: one row, never throws
- The sent mark and the outbox
- The push route
- What a leaked push secret can do
- Adapting the code to another stack

## The row this code expects

Adapt the names; keep the meaning.

| Column | Meaning |
|---|---|
| `id` | The row's id (a uuid in the examples) |
| `recipient_email` | Who it is for, lower-cased |
| `kind` | The app's own type of notification (`mention`, `assigned`, ...) |
| `title`, `snippet` | What the bell shows |
| `subject_id` | The record the notification is about (a ticket, an order, a feedback item) |
| `created_at`, `read_at` | When it happened; when it was read, or empty |
| `pigeon_relayed_at` | **New.** When it was sent to Pigeon, or empty |

## The template (made by an operator)

`generic.notification` exists in every tenant and takes a title and a body, but it has **no link**. A notification that should open a page needs the app's own template. Only a signed-in operator can make one, in Pigeon's console, never the app's key. Ask the user to do it (or to sign in so you can do it with them watching), in the app's sub-tenant:

1. **Templates › New template**, key `myapp.notification`.
2. Placeholders: `title` (text, required), `body` (text, required), `link` (link, optional).
3. An **in-app** text, in English: title `{{title}}`, body `{{body}}`, link `{{link}}`.
4. Class: **non-transactional**, so the person's on/off choice applies.
5. **Make live.**

Then send one test notification to yourself and read it back with `inbox.list`. Until the template exists and is live, a send with it answers `validation_failed` and creates no message. `details[].code` says why: `template_not_found` (no such template, or not live), `template_no_variant` (it has no in-app text), `locale_unavailable`, or a variable that is not one of its placeholders. `sendNotification` below then falls back to the generic one, which is why a missing template shows up as "notifications without a link", not as an error.

Limits to respect, because a value over a limit is refused with `validation_failed` (`too_long`), not cut:

| Template | `title` | `body` |
|---|---|---|
| `generic.notification` | 120 | 1800 |
| A template made in the console | **500** for any text placeholder, unless the placeholder was given its own maximum. The console's placeholder editor has no field for one. | **500**, likewise |

The inbox itself keeps a title of at most 120 characters and a text of at most 2000; a message whose rendered text is longer fails after acceptance instead of being shortened. So clip in the app: 120 for the title, 500 for the text with your own template, 1800 with the generic one. Both are plain text; markup is shown as text.

## The link: how the app finds its row again

Pigeon keeps nothing of the app's row. The link therefore does two jobs: it opens the right page from any app that shows the notification, and it names the row.

```ts
// lib/communication/links.ts
/** Where people reach the app. Used when this deployment has no https address of its own (a local one). */
const PUBLIC_ORIGIN = 'https://myapp.example.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only an absolute https link survives: an http one is dropped without an error, anything else is refused. */
function origin(): string {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_APP_URL ?? '');
    return url.protocol === 'https:' ? url.origin : PUBLIC_ORIGIN;
  } catch {
    return PUBLIC_ORIGIN;
  }
}

/** The page the bell opens for this notification, with the row's id added. `hrefOf` is the app's existing function. */
export function pigeonLink(row: { id: string } & Parameters<typeof hrefOf>[0]): string {
  const href = hrefOf(row);
  if (!href) return `${origin()}/notifications?n=${encodeURIComponent(row.id)}`;
  return `${origin()}${href}${href.includes('?') ? '&' : '?'}nid=${encodeURIComponent(row.id)}`;
}

/** The row a Pigeon notification's link names, or null (an announcement's link names none). */
export function notificationIdOfLink(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const params = new URL(link).searchParams;
    const id = params.get('nid') ?? params.get('n');
    return id && UUID.test(id) ? id.toLowerCase() : null;
  } catch {
    return null;
  }
}
```

Things that go wrong here:

- **A local deployment builds `http://localhost` links.** A `link` placeholder accepts an absolute `http` or `https` address of at most 2048 characters and refuses anything else with `validation_failed` (a relative path, say). An `http` one then passes the template and is dropped by the inbox without an error, as is an `https` one that carries a user name or password. Either way the app can no longer find its row, so the notification shows as plain text. Hence the fallback to the public origin.
- **The origin comes from a variable of the app's own** (`NEXT_PUBLIC_APP_URL` here). Use whatever the app already has for its public address, and make sure staging has its own value, or its links lead to production.
- **A link from someone else.** The id in a link is only ever used to look up a row *of the caller's own*. A link that names another person's row shows nothing of it.
- The extra `nid` parameter must be harmless to the page it lands on. Check that the page ignores unknown parameters.

The row id also travels as `reference: { notificationId }`. That copy comes back in Pigeon's events (Step 8 of the skill); the copy in the link comes back when listing. You need both.

## Tags

```ts
// lib/communication/tags.ts
/** Only the kinds that match a tab another app shows. Everything else is sent without a tag ("General" in Cockpit). */
const TAGS: Record<string, string> = {
  mention: 'mention',
  comment: 'comment',
  team_comment: 'comment',
};
export const tagOf = (kind: string): string | undefined => (Object.hasOwn(TAGS, kind) ? TAGS[kind] : undefined);
```

A tag is a lowercase word, `^[a-z][a-z0-9_-]{0,31}$`, and `none` is not a tag (it names "untagged" in a filter). Cockpit has tabs for `mention`, `comment`, `task` and `approval`. Agree the mapping with the user; do not invent tags for kinds that have no tab. The app's own bell does not depend on the tag: it reads the kind from its own row.

## `sendNotification`: one row, never throws

```ts
// lib/communication/notify.ts
import { deriveIdempotencyKey } from '@xtremax/pigeon';
import { CommunicationError, type CommunicationClient } from '@xtremax/pigeon/client';
import { pigeonLink } from './links';
import { personIdOf } from './person';
import { tagOf } from './tags';

const IN_APP_CHANNEL = 'in-app'; // the key `channels.list()` names for medium `in_app`
export const NOTIFICATION_TEMPLATE = 'myapp.notification';
export const GENERIC_TEMPLATE = 'generic.notification';
const TITLE_MAX = 120;
/** A text placeholder of a template made in the console takes 500 characters; the generic template's body takes 1800. */
const OWN_BODY_MAX = 500;
const GENERIC_BODY_MAX = 1800;
/** A template's body is required, and a few notifications have no text of their own. */
const NO_TEXT = 'Open the app to see the details.';
/** How long the app's own template is taken to be missing before it is asked for again. */
const MISSING_FOR_MS = 10 * 60_000;

export interface NotificationRow {
  id: string;
  recipient_email: string;
  kind: string;
  title: string;
  snippet: string | null;
  subject_id: string | null;
}
export interface SendResult {
  /** Whether Pigeon took it. A person who switched the app off is still "taken": Pigeon applies that later. */
  accepted: boolean;
  messageId?: string;
}

const missingUntil = new WeakMap<CommunicationClient, number>();
/** What Pigeon answers when the template is not there for this send. Any other refusal is a fault in the request itself. */
const TEMPLATE_MISSING = ['template_not_found', 'template_no_variant', 'locale_unavailable'];
const templateMissing = (error: unknown): boolean =>
  error instanceof CommunicationError && error.code === 'validation_failed' && error.details.some((d) => TEMPLATE_MISSING.includes(d.code ?? ''));

export async function sendNotification(client: CommunicationClient, row: NotificationRow): Promise<SendResult> {
  try {
    const personId = personIdOf(row.recipient_email);
    if (!personId) return { accepted: false };
    const tag = tagOf(row.kind);
    const title = row.title.slice(0, TITLE_MAX);
    const body = row.snippet?.trim() || NO_TEXT;
    const request = {
      channel: IN_APP_CHANNEL,
      recipient: { personId },
      ...(tag ? { tag } : {}),
      // Comes back with Pigeon's events about the message, so a read made in another app finds the row.
      reference: { notificationId: row.id },
      // The row's id makes the key: asking again never makes a second notification.
      idempotencyKey: await deriveIdempotencyKey('myapp-notification', row.id, personId),
    };
    const own = () => client.messages.send({ ...request, templateKey: NOTIFICATION_TEMPLATE, variables: { title, body: body.slice(0, OWN_BODY_MAX), link: pigeonLink(row) } });
    const generic = () => client.messages.send({ ...request, templateKey: GENERIC_TEMPLATE, variables: { title, body: body.slice(0, GENERIC_BODY_MAX) } });

    let message;
    if ((missingUntil.get(client) ?? 0) > Date.now()) {
      message = await generic();
    } else {
      try {
        message = await own();
      } catch (error) {
        if (!templateMissing(error)) throw error;
        // Nothing was created by the refused request, so the same key is free for the generic one.
        missingUntil.set(client, Date.now() + MISSING_FOR_MS);
        message = await generic();
      }
    }
    if (message.state === 'failed') {
      console.error('[communication] notification', row.id, 'was refused by Pigeon');
      return { accepted: false };
    }
    return { accepted: true, messageId: message.id };
  } catch (error) {
    // Pigeon has this row already, sent with other text (the row was updated after it was sent). The person has the
    // notification, so there is nothing to send again.
    if (error instanceof CommunicationError && error.code === 'idempotency_conflict') return { accepted: true };
    // The row's id, the error's code and which field was refused: never the person, the text or the key.
    const why = error instanceof CommunicationError ? [error.code, ...error.details.map((d) => `${d.field ?? '?'}:${d.code ?? '?'}`)].join(' ') : error instanceof Error ? error.name : 'unknown';
    console.error('[communication] notification', row.id, 'not sent:', why);
    return { accepted: false };
  }
}
```

Why each part is there:

- **`idempotency_conflict` is success.** Pigeon answers it when the same key arrives with a request that differs in anything: the text (the app updated the row in place after sending it, the usual case), the template (sent with the generic one, asked again with the app's own), the tag or the link's origin. In every case the person already has the notification. Treating it as a failure would retry it for ever. Keys are remembered per API client, for a week by default.
- **The fallback is only for a missing template,** recognised by the detail codes, and it is remembered for ten minutes so a tenant without the template does not pay for two requests per notification. Any other `validation_failed` (a value too long, a variable the template does not have, a malformed tag) is a fault in the request: it is logged with the field and the code, the row stays unsent, and it is tried again the next time anything asks. Falling back on every refusal, as the worked example's first version did, would let one bad row turn every notification of that server linkless for ten minutes.
- **`recipient.personId`, not an address.** The in-app inbox is keyed by the person id; the same helper makes it when reading.
- **No consent check.** Pigeon accepts the message and its worker refuses it for a person who opted out. The app must not know or care.

## The sent mark and the outbox

One nullable timestamp column on the notifications table. Empty means "not sent": every row from before the switch-over, and a newer one that has not got through yet.

```ts
// lib/communication/outbox.ts
import { communication } from './client';
import { afterCutover, pigeonCutover } from './cutover';
import { sendNotification, type NotificationRow } from './notify';
import { personIdOf } from './person';

const MAX_ROWS = 100; // per call
const CONCURRENCY = 5;
const RETRY_ROWS = 20; // of one person's unsent rows, when they open the app

type OutboxRow = NotificationRow & { created_at: string; pigeon_relayed_at: string | null };

// The app's own data access, with its service credentials. Both throw on failure.
declare function readRows(filter: unknown, opts: { sort?: string; limit: number }): Promise<OutboxRow[]>;
declare function patchRows(filter: unknown, changes: Record<string, unknown>): Promise<void>;
declare function isId(value: string): boolean;

const active = (): boolean => pigeonCutover() !== null && communication() !== null;

/** Sends the rows that are due (from the switch-over on, not sent yet) and marks the ones Pigeon took. Answers their ids. */
async function sendDue(rows: OutboxRow[]): Promise<string[]> {
  const client = communication();
  if (!client) return [];
  const due = rows.filter((row) => !row.pigeon_relayed_at && afterCutover(row.created_at));
  const sent: string[] = [];
  for (let start = 0; start < due.length; start += CONCURRENCY) {
    const batch = due.slice(start, start + CONCURRENCY);
    const results = await Promise.all(batch.map((row) => sendNotification(client, row)));
    results.forEach((result, i) => result.accepted && sent.push(batch[i]!.id));
  }
  if (sent.length > 0) await patchRows({ id: { _in: sent } }, { pigeon_relayed_at: new Date().toISOString() });
  return sent;
}

/** These rows. The caller names rows only; what is sent is read from the table here. */
export async function pushNotifications(ids: readonly string[]): Promise<number> {
  try {
    if (!active()) return 0;
    const wanted = [...new Set(ids.filter(isId))].slice(0, MAX_ROWS);
    if (wanted.length === 0) return 0;
    return (await sendDue(await readRows({ id: { _in: wanted } }, { limit: MAX_ROWS }))).length;
  } catch (error) {
    console.error('[communication] notifications not pushed:', error instanceof Error ? error.message : 'unknown');
    return 0;
  }
}

/** Everything about one record that was not sent yet, whoever it is for. For a script that names what it wrote about. */
export async function pushUnsentForSubject(subjectId: string): Promise<number> {
  try {
    const cutover = pigeonCutover();
    if (!cutover || !communication() || !isId(subjectId)) return 0;
    const filter = { _and: [{ subject_id: { _eq: subjectId } }, { created_at: { _gte: cutover.toISOString() } }, { pigeon_relayed_at: { _null: true } }] };
    return (await sendDue(await readRows(filter, { sort: 'created_at', limit: MAX_ROWS }))).length;
  } catch (error) {
    console.error('[communication] notifications of a record not pushed:', error instanceof Error ? error.message : 'unknown');
    return 0;
  }
}

/** The rows a write just made, from the data service's answer to that write (one row or several). For the app's own code. */
export async function pushCreated(res: Response | undefined): Promise<number> {
  try {
    if (!res?.ok || !active()) return 0;
    const data: unknown = (await res.json())?.data;
    const ids = (Array.isArray(data) ? data : [data]).map((row) => (row && typeof row === 'object' ? (row as { id?: unknown }).id : null)).filter((id): id is string => typeof id === 'string');
    return ids.length > 0 ? await pushNotifications(ids) : 0;
  } catch {
    return 0;
  }
}

/** The person's rows that did not get through when they were written. Called when they open the app. Answers the ids it sent. */
export async function pushUnsentFor(email: string): Promise<string[]> {
  try {
    const cutover = pigeonCutover();
    if (!cutover || !communication()) return [];
    const filter = { _and: [{ recipient_email: { _eq: personIdOf(email) } }, { created_at: { _gte: cutover.toISOString() } }, { pigeon_relayed_at: { _null: true } }] };
    return await sendDue(await readRows(filter, { sort: 'created_at', limit: RETRY_ROWS }));
  } catch (error) {
    console.error('[communication] unsent notifications not pushed:', error instanceof Error ? error.message : 'unknown');
    return [];
  }
}
```

Notes:

- `pushCreated` reads the body of the response it is given. Pass it a response nobody else reads, or a clone.
- `pushUnsentFor` answers the ids it just sent because Pigeon lists a notification a moment after accepting it; the list shows those rows from the table meanwhile.
- `pushUnsentForSubject` sends rows for *every* recipient of that record, including one written earlier by another writer and still waiting. That is intended: it is how a backlog drains without anyone opening the app. It also means a row for an address with no account (an outside person who sent something in) gets an inbox item in Pigeon that nobody reads. Harmless, but know it.
- The row is marked only when Pigeon took it, so a failed send is tried again the next time anything asks.

## The push route

For callers outside the app's own code. Bearer secret, ids only.

```ts
// app/api/internal/notifications/push/route.ts
import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { pushNotifications, pushUnsentForSubject } from '@/lib/communication/outbox';

export const dynamic = 'force-dynamic';
const MAX_IDS = 100;

/** Compares in constant time, so the answer's timing says nothing about the secret. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.PIGEON_PUSH_SECRET;
  // Without the secret the route is not there.
  if (!secret) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!given || !sameSecret(given, secret)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { ids?: unknown; subject_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (body?.subject_id !== undefined) {
    const subject = body.subject_id;
    if (typeof subject !== 'string' || subject.length === 0 || subject.length > 64) return NextResponse.json({ error: 'Send { subject_id: "<id>" }' }, { status: 400 });
    return NextResponse.json({ sent: await pushUnsentForSubject(subject) });
  }
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => typeof id === 'string')) {
    return NextResponse.json({ error: `Send { subject_id } or { ids: [up to ${MAX_IDS} ids] }` }, { status: 400 });
  }
  return NextResponse.json({ sent: await pushNotifications(ids as string[]) });
}
```

If the app's middleware redirects unauthenticated `/api/*` calls to a login page, exclude this route: its caller has no session, only the secret.

Checking a deployment from outside, without knowing the secret: `POST` with no `Authorization` answers **404** while the secret is not deployed and **401** once it is. With the secret and a well-formed id that names nothing, it answers `200 {"sent":0}`.

## What a leaked push secret can do

Ask for a row that already exists to be sent to the person it was already written for, once. It cannot supply text, choose a recipient, read anything or send twice. That is why the route takes ids only, and why it is acceptable to keep the secret where a backend script can read it (see `backend-scripts.instructions.md`). Rotate it by changing the deployment's variable and the scripts' copy together.

## Adapting the code to another stack

The samples are Next.js App Router route handlers over a data service that answers `{ data: ... }` and filters with `{ _and, _eq, _in, _null, _gte }` objects. The design does not depend on either. What to change:

- **`readRows` and `patchRows`** are the app's own data access. Write the three filters (these ids; this record's unsent rows since the switch-over; this person's unsent rows since the switch-over) in whatever the app uses: SQL, an ORM, another API.
- **`pushCreated(response)`** fits a write that answers the created rows over HTTP. With an ORM or SQL there is no such response: call `pushNotifications(ids)` with the ids the insert returned.
- **Row ids.** The samples take a uuid (`UUID` in `links.ts`, `isId` everywhere). With integer or other ids, change both checks. If you forget `notificationIdOfLink`, nothing fails: every notification from Pigeon simply pairs with no row and shows as plain text.
- **The recipient.** The samples keep the person's email on the row and use it, lower-cased, as the person id. If the row holds a user id instead, resolve the email when sending, and make `pushUnsentFor` and `getOwnNotifications` filter by that user id. The person id sent to Pigeon and the one used to read must still be the same string.
- **The routes** are plain `Request` to `Response` functions; any server framework can host them. `createEventHandler` and `createPreferencesHandler` take a standard `Request`.
