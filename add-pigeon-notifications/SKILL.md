---
name: add-pigeon-notifications
description: Add in-app notifications to an app with Pigeon (the Buildpad Communication Gateway) - a notification bell with an unread badge, a panel, a full list and an on/off preference from the @xtremax/pigeon npm package, plus sending notifications from server code. Use whenever the user asks for a notification bell, in-app notifications, a notification inbox or centre, an unread badge, "notify the user when X happens", or mentions Pigeon or its connector on the Buildpad platform (the card reads Pigeon, the provider key is communication), even if they do not name the package. Also use it for notification settings, opt-in and opt-out, unsubscribe and consent for messages sent through Pigeon. Do not build a custom bell, a notifications table, polling code or a local consent flag - this skill replaces all of that.
user-invokable: true
---

# Add Pigeon Notifications

> This copy was taken from `@xtremax/pigeon` 0.12.2. Pigeon's repository is the source: `npx @xtremax/pigeon add-skill` in a project installs the package's own copy over this one, which is how a project gets a newer skill.

Gives an app a notification bell and the code to send notifications, using **Pigeon** and its npm package `@xtremax/pigeon`. Pigeon stores the notifications, the read state and each person's on/off choice. The app stores nothing.

This skill ships inside the package. `npx @xtremax/pigeon add-skill` copies it into the app's `.claude/skills/` (and `.kiro/skills/`); run that again after upgrading the package to get the newer skill. It is self-contained: it assumes you have none of Pigeon's own repository.

**An app that already has in-app notifications of its own** (its own table, bell or page that people use) does not start here: replacing them would lose their history and their links. Use `migrate-notifications-to-pigeon`, which ships beside this skill. It keeps the app's bell and sends its notifications through Pigeon.

## What you are building

```
browser: the bell  ->  the app's own route: /api/communication/inbox/*  ->  Pigeon
(from the package)     (one file, from the package's handler)               (holds the notifications)

the app's server code  ->  communication.messages.send(...)  ->  Pigeon  ->  the person's bell
```

Three small pieces, all from one package:

| Piece | Where | From |
|---|---|---|
| The route the bell calls | `app/api/communication/inbox/[...path]/route.ts` | `@xtremax/pigeon/inbox` |
| A settings page, if the app has one | a route and one component | `@xtremax/pigeon/preferences`, `@xtremax/pigeon/preferences-react` |
| The bell | the app's header | `@xtremax/pigeon/inbox-react` |
| Sending | wherever something happens that a person should know | `@xtremax/pigeon/client` |

A bell shows a person two things: what **this app** sent them, and the organisation's **announcements**. Another app's notifications never appear in it. There is nothing to configure for that.

## The rules

These are what keeps the integration safe. Each has a reason; do not trade one away for convenience.

1. **The key stays on the server.** `COMMUNICATION_API_KEY` is a secret that can read anybody's notifications. Never give it a `NEXT_PUBLIC_` name, never send it to the browser, never log it.
2. **The browser never calls Pigeon.** It calls the app's own route, and that route decides who the person is. This is why a person can only ever see their own notifications.
3. **The person comes from the app's own session only.** `resolvePerson` reads the signed-in user on the server. Never read a person id from the request's path, query or body: anyone could put another person's id there.
4. **One id per person, everywhere.** The id you send to (`personId`) must be the exact string `resolvePerson` returns. Use one helper for both (Step 4). A mismatch is the most common mistake: the message is delivered and the bell stays empty.
5. **Do not build what the package has.** No custom bell, panel, unread counter, polling hook, notifications collection or "mark as read" endpoint. No `CollectionList` for notifications: they are not a collection of this app.
6. **A notification must never break the action that caused it.** If sending fails, log it and carry on (Step 7).
7. **Pigeon decides who may be messaged, not the app.** Keep no opt-in or opt-out flag in the app and do not check one before sending (see "Consent" below).

The package's preference dialog uses Mantine's `Switch` internally. That is inside the package, not app code, so the Buildpad-First rule does not apply to it. Do not wrap or replace it.

## Before you start

**1. The app must have** Next.js (App Router), React 19, Mantine 8 (`@mantine/core`, `@mantine/hooks`) and `@tabler/icons-react`. Every Buildpad starter has them. Check `package.json`. If the app is not on React and Mantine, read `references/inbox-contract.instructions.md`: the route still works, and you build the bell against its six operations.

**2. You need a key and Pigeon's address.** Look in this order, and stop at the first that has them:

- `get_project_detail` (the platform MCP tool): if `connectors[]` has `communication` (the connector whose card on the Connectors page reads "Pigeon"), its variables are `COMMUNICATION_API_KEY` and `COMMUNICATION_URL`.
- `.env.local` already has both.
- Otherwise **ask the user for both**. Do not invent them and do not continue without them. Tell the user how an operator gets them, in Pigeon's console:
  1. Open the organisation's tenant and add a **sub-tenant** for this app (this is what gives the app a bell of its own).
  2. Switch to that sub-tenant, then **Delivery › API clients › New API client**. The key is shown once.
  3. Under **Channels**, the in-app channel must be switched on for the tenant.

**3. The package must be installable.** If `pnpm add @xtremax/pigeon` answers 404, the package is not published yet or the registry is wrong. Stop and tell the user. Do not recreate the bell by hand.

## Step 1: Install

```bash
pnpm add @xtremax/pigeon
```

Version 0.5.0 or later. No component files are copied into the app.

If you are reading this skill from `node_modules/@xtremax/pigeon/skills/`, the package is already installed: run `npx @xtremax/pigeon add-skill` so the skill is in the project for the next session, and carry on.

## Step 2: Environment

`.env.local`:

```env
COMMUNICATION_API_KEY=<the key>
COMMUNICATION_URL=<Pigeon's address, for example https://pigeon.example.com>
```

For a deployed app on AWS Amplify, do both of these, or the running app will not see the variables:

- Set the two variables on the Amplify app (the `amplify_set_env_vars` platform tool, or the Amplify console).
- Add them to `amplify.yml`, in the build commands, beside the other server-only variables:

```yaml
        - echo "COMMUNICATION_API_KEY=$COMMUNICATION_API_KEY" >> .env.production
        - echo "COMMUNICATION_URL=$COMMUNICATION_URL" >> .env.production
```

## Step 3: Check the key works

Run this once, from the app's folder. It prints where the key sits and which channels it can use. It never prints the key.

```bash
node --env-file=.env.local --input-type=module -e "import { createCommunicationClient } from '@xtremax/pigeon/client'; const c = createCommunicationClient(); console.log(await c.ping()); console.log(await c.channels.list());"
```

Read the output:

- `scopes` must include `inbox:read` and `inbox:write`. If not, the key is an old one: ask the user for a new key.
- `subKey` is the app's sub-tenant, or `null` for a key at tenant level. Either works. With `null`, the app shares a bell with every other tenant-level app.
- In the channel list, find the entry with `medium: 'in_app'` and `ready: true`. Its `key` is the channel you send on, usually `in-app`. If there is none, the operator has to switch the in-app channel on; nothing can be sent until then.

## Step 4: Who the person is

```ts
// lib/communication/person.ts
/** The id Pigeon knows a person by: their email, in lower case. Used for reading and for sending. */
export const personIdOf = (email: string): string => email.trim().toLowerCase();
```

Use the lower-cased email unless the user tells you otherwise. It is the same in every app of the organisation, so an announcement read in one app's bell is read in the others.

And one function that says who is signed in. Every route of this skill uses it:

```ts
// lib/communication/session.ts
import { personIdOf } from './person';
import { createClient } from '@/lib/supabase/server';

/** Who is signed in, from this app's own session. null means nobody. Never read a person from the request. */
export async function resolvePerson(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.email ? personIdOf(data.user.email) : null;
}
```

`createClient` from `@/lib/supabase/server` is how a Buildpad starter reads the signed-in user, on an Engine project and on a Supabase project alike. If the app signs people in another way, read the user from that session instead. The rule is only: from the server's session, never from the request.

## Step 5: The route

One file. It needs no other code.

```ts
// app/api/communication/inbox/[...path]/route.ts
import { createInboxHandler } from '@xtremax/pigeon/inbox';
import { resolvePerson } from '@/lib/communication/session';

export const dynamic = 'force-dynamic';

const handler = createInboxHandler({
  resolvePerson,
  // The browser is never told why something failed. This is where you see it.
  onError: (error) => console.error('[communication-inbox]', error),
});

export { handler as GET, handler as POST, handler as PUT };
```

- In an app with locale routes (`app/[lang]/...`), the route still lives at `app/api/...`, not under `[lang]`.
- **Check the middleware.** A signed-out call to this route must get the handler's own `401` JSON, not a redirect to a login page. If the app's middleware redirects `/api/*` requests, exclude `/api/communication/inbox`.
- The handler reads the key and the address on the first request. A missing one answers `503 unavailable` and never stops the build.

## Step 6: The bell

Import the stylesheet once, in the root layout, **after** Mantine's:

```tsx
// app/layout.tsx
import '@mantine/core/styles.css';
import '@xtremax/pigeon/inbox-react/styles.css';
```

Put the bell in the header that signed-in people see. In a Buildpad starter that is `<AppShell.Header>` in `components/layout/AuthenticatedShell.tsx`:

```tsx
import { InboxProvider, NotificationBell } from '@xtremax/pigeon/inbox-react';

<InboxProvider>
  <NotificationBell />
</InboxProvider>
```

- It must render inside `MantineProvider`, and only for signed-in people.
- It follows the app's Mantine theme and colour scheme, so in most apps there is nothing to style. When the user asks for a different look, use the `appearance` prop (`accent`, `radius`, `density`, `badge`), the `--pigeon-*` CSS variables or `classNames`: "Making it look like your app" in `references/inbox-contract.instructions.md`. Never override Mantine's internal classes.
- In an app with locale routes, pass the locale: `<InboxProvider locale={lang}>`. For a language other than English pass `labels` too; the list of labels is in `references/inbox-contract.instructions.md`.
- Render it once per page: one `InboxProvider` with one `NotificationBell`. Each provider asks for the count on its own, so two of them double the calls.

## Step 7: Send notifications

One module makes the client, lazily, so a missing key cannot break the build:

```ts
// lib/communication/client.ts
import { createCommunicationClient, type CommunicationClient } from '@xtremax/pigeon/client';

let client: CommunicationClient | undefined;
/** Server only. Reads COMMUNICATION_API_KEY and COMMUNICATION_URL. */
export const communication = (): CommunicationClient => (client ??= createCommunicationClient());
```

One function sends, and never throws:

```ts
// lib/communication/notify.ts
import { deriveIdempotencyKey } from '@xtremax/pigeon';
import { CommunicationError } from '@xtremax/pigeon/client';
import { communication } from './client';
import { personIdOf } from './person';

/** The in-app channel's key, as `channels.list()` named it in Step 3. */
const IN_APP_CHANNEL = 'in-app';

export interface Notification {
  /** The recipient's email. */
  to: string;
  /** Plain text, at most 120 characters. */
  title: string;
  /** Plain text, at most 1800 characters. */
  body: string;
  /** What makes this notification unique: the event, the record and the recipient. Sent twice with the same parts, it arrives once. */
  dedupe: Array<string | number>;
  /** Optional: what kind of notification this is, for Cockpit's tabs: 'mention', 'comment', 'task' or 'approval'. Leave it out when none fits. */
  tag?: string;
}

/** Sends one in-app notification. Answers whether Pigeon accepted it. Never throws: a notification must not break the action that caused it. */
export async function notify({ to, title, body, dedupe, tag }: Notification): Promise<boolean> {
  try {
    const personId = personIdOf(to);
    const message = await communication().messages.send({
      templateKey: 'generic.notification',
      channel: IN_APP_CHANNEL,
      recipient: { personId },
      variables: { title: title.slice(0, 120), body: body.slice(0, 1800) },
      idempotencyKey: await deriveIdempotencyKey(...dedupe, personId),
      ...(tag ? { tag } : {}),
    });
    // `failed` here is usually the person's own choice: they switched this app's notifications off.
    return message.state !== 'failed';
  } catch (error) {
    console.error('[communication] notification not sent:', error instanceof CommunicationError ? error.code : error);
    return false;
  }
}
```

Call it from server code only (an API route or a server action), after the action itself has succeeded:

```ts
await notify({
  to: member.email,
  title: 'You were added to Finance',
  body: 'Open Organisations to see your unit.',
  dedupe: ['unit-member-added', unit.id],
});
```

What to know when choosing what to send:

- **Ask the user which events should notify whom** if they have not said. Do not notify on everything.
- **Do not notify the person who did the action** about their own action.
- **`generic.notification`** is a template every tenant has: a title and a body, plain text. Markup is shown as text.
- **A notification that opens a page** needs a template with a link, which an operator adds under **Templates** in Pigeon's console (an in-app variant with a `link`). Use its key as `templateKey` and pass its variables. Only absolute `https://` links open. You cannot create a template from the app: ask the user.
- **`tag`** says what kind of notification it is, so Cockpit (which shows a person every app's notifications) files it under the right tab: `mention`, `comment`, `task` or `approval`; anything else shows as General. It is a lowercase word (`^[a-z][a-z0-9_-]{0,31}$`, not `none`). Leave it out when none fits. It needs `@xtremax/pigeon` 0.6.0 and a Pigeon that accepts it: an older Pigeon refuses it as an unknown field.
- **Many recipients:** call `notify` once per person. For "everyone in the organisation", that is an announcement, which an operator sends from Pigeon's console; do not loop over all users.
- **`dedupe`** must name the event and the record; the recipient is added for you. Sent again with the same parts, the notification arrives once, which is what makes a retry safe. So when the same thing can truly happen twice (added, removed, added again), include what tells the two apart, such as the id of the membership record. The same parts with different text are refused.

## Consent

A person can switch notifications off, and Pigeon enforces it. For in-app notifications this is **already done** when the steps above are done:

- The bell has "Notification preferences", where a person switches **this app's** notifications off or on. Other apps and the organisation's announcements are not affected.
- When it is off, `notify` answers `false` and nothing arrives. That is the person's choice, not a failure: do not retry, do not send by another route, do not tell the person who triggered it.

What the app must not do, because each of these breaks a choice the person made:

- **No consent kept in the app**: no `notifications_enabled` column, no settings collection for it, no cached copy. Pigeon is where the choice lives, so it also holds when the person changes it somewhere else.
- **No check before sending.** Send, and let Pigeon refuse.
- **No switching a person back on for them**, and no pre-ticked box.

Read `references/consent.instructions.md` before you build any of these. It has the code and the wording:

- a **notification settings page** (email, WhatsApp and in-app switches in one place): the package has the route and the component, `createPreferencesHandler` and `NotificationPreferences`, so it is two short files;
- sending **email or WhatsApp** through Pigeon as well, where choices cover every app of the organisation and WhatsApp needs an explicit opt-in;
- **collecting a phone number**, importing people, or recording a choice on someone's behalf;
- messages that **must always arrive** (receipts, security alerts);
- **erasing** a person.

## Step 8: Tests

Add these. They are quick, and the first group needs no key.

**Playwright, signed out** (the route protects itself):

```ts
test('the inbox route refuses a signed-out caller and a foreign origin', async ({ request }) => {
  const signedOut = await request.get('/api/communication/inbox/summary');
  expect(signedOut.status()).toBe(401);
  expect((await signedOut.json()).error.code).toBe('not_signed_in');

  const foreign = await request.post('/api/communication/inbox/read-all', { headers: { origin: 'https://evil.example' }, data: {} });
  expect(foreign.status()).toBe(403);

  expect((await request.get('/api/communication/inbox/everyone')).status()).toBe(404);
});
```

**Playwright, signed in** (with the app's existing test sign-in): the bell is in the header and opens.

```ts
const bell = page.getByRole('button', { name: /^Notifications/ });
await expect(bell).toBeVisible();
await bell.click();
await expect(page.getByRole('dialog').getByRole('heading', { name: 'Notifications' })).toBeVisible();
```

**Vitest:** `personIdOf(' Ana@Acme.com ')` is `'ana@acme.com'`; and `notify` answers `false` without throwing when the client throws (mock `./client`).

## Step 9: Verify

- [ ] `pnpm build` and the type check pass.
- [ ] Signed out, `GET /api/communication/inbox/summary` answers `401` with `{"error":{"code":"not_signed_in",...}}`, as JSON and not as a redirect.
- [ ] Signed in, the same call answers `200` with `unreadCount`, and the bell shows in the header.
- [ ] Trigger a `notify`. The badge appears at the bell's next check, within 60 seconds. Opening the bell shows the notification; selecting it marks it read.
- [ ] `grep -rn "COMMUNICATION_API_KEY" app components lib` shows no file with `'use client'` and no `NEXT_PUBLIC_` name.
- [ ] No custom bell, notifications collection or polling code was added, and no field or collection that stores an opt-in or opt-out.
- [ ] The app's docs say where notifications are sent from and which two variables a deployment needs.

## When it does not work

| What you see | Cause |
|---|---|
| `pnpm add` answers 404 | The package is not published, or the registry is not npm's. Stop and tell the user. |
| The bell's calls answer `503 unavailable` | The key or the address is missing or wrong, or `resolvePerson` threw. The server log has the real error after `[communication-inbox]`. On Amplify, the two `amplify.yml` lines are usually what is missing. |
| The bell's calls answer `401 not_signed_in` while signed in | `resolvePerson` returned `null`: the session is not read in the route. |
| The bell's calls return HTML, or the bell never shows a count | The middleware redirects the route to a login page. Exclude `/api/communication/inbox`. |
| A send throws `channel_unavailable` | The in-app channel is not switched on for the tenant, or `IN_APP_CHANNEL` is not the key that `channels.list()` named. |
| A send throws `forbidden` | The key lacks a scope. Ask for a new key. |
| The message is delivered but the bell is empty | The `personId` sent to differs from what `resolvePerson` returns, or the key used for sending sits in another sub-tenant than the key the route uses. Use one key and `personIdOf` on both sides. |
| `notify` answers `false` and nothing is logged | The message was refused by the person's own choice: they switched this app's notifications off in the bell's preferences. This is correct. |
| The list inside the bell looks unstyled | The stylesheet import of Step 6 is missing. |
| An error says `MantineProvider` was not found | The bell is rendered outside `MantineProvider`. |

## Reference

`references/consent.instructions.md`: who decides whether a message goes out, the rules for an app, the defaults per medium, registering people and addresses, a settings page from the package's `createPreferencesHandler` and `NotificationPreferences` (options, labels and the route's contract), transactional templates and erasure.

For an app whose notifications are about a thread (comments, replies, mentions) and that wants people to read and answer it from Cockpit: the sibling skill `add-cockpit-threads`. For the overall path across the package's skills: `integrate-with-pigeon`.

`references/inbox-contract.instructions.md`: every option of `InboxProvider` and `createInboxHandler`, how to make the components look like the app (the `appearance` prop, CSS variables and a class for each part), the list of labels for translation, the six operations of the route with their answers and error codes, calling the inbox directly from server code, and what to do in an app without React or Mantine.
