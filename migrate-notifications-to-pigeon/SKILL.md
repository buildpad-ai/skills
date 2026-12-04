---
name: migrate-notifications-to-pigeon
description: Move an app that ALREADY has its own in-app notifications (its own notifications table, bell, notifications page, deep links, database hooks or scripts that write notification rows) onto Pigeon with the @xtremax/pigeon package, without the people who use it seeing a change. Keeps the app's own bell and page, its old notifications and its old links; sends every new notification to Pigeon at once so it also shows in other apps (Cockpit); keeps read state the same in both; adds the per-app on/off switch (consent). Use this whenever the user says "integrate our notifications with Pigeon", "send our existing notifications to Pigeon / Cockpit", "migrate the notification bell to Pigeon", "our notifications should show in Cockpit", "keep our bell but use Pigeon", "sync read state with Pigeon", or asks for a plan or a breaking-change assessment for such a move, even if they do not name this skill. For an app that has NO notifications yet, use add-pigeon-notifications instead.
user-invokable: true
---

# Migrate existing notifications to Pigeon

> This copy was taken from `@xtremax/pigeon` 0.12.2. Pigeon's repository is the source: `npx @xtremax/pigeon add-skill` in a project installs the package's own copy over this one, which is how a project gets a newer skill.

Puts an app's existing in-app notifications through **Pigeon** (`@xtremax/pigeon`) while the app keeps its own bell, its own notifications page, its history and its links. Written from a real migration that is live in production (the worked example is in `references/worked-example.instructions.md`).

It ships inside the package beside `add-pigeon-notifications`. `npx @xtremax/pigeon add-skill` copies both into the app's `.claude/skills/`, and into `.kiro/skills/` when the project has a `.kiro` folder.

The code samples are Next.js App Router over a data service with uuid row ids and the recipient's email on each row, because that is where this was built. The design does not depend on any of it: "Adapting the code to another stack" in `references/sending.instructions.md` says what to change.

## Which skill

| The app today | Use |
|---|---|
| No notifications at all | `add-pigeon-notifications`: the package's own bell, nothing stored in the app |
| Its own table, bell or page that people already use | **this skill** |
| Notifications about threads people should answer from Cockpit | this skill (or `add-pigeon-notifications`) first, then `add-cockpit-threads` |
| Not sure, or wants the whole path with who does what | `integrate-with-pigeon` |

The two share the basics (the key, the person id, the client, consent). Where this skill says "as in `add-pigeon-notifications`", read that skill's step: it is in the sibling folder.

Scope: **in-app notifications**. Email and WhatsApp through Pigeon are a later phase with different consent rules; leave the app's own emails as they are and do not add an email switch that promises something the app does not do.

## What you are building

```
a writer (app code, or a database hook / script)
   1. saves the row in the app's own table          (as today: nothing downstream changes)
   2. sends that row to Pigeon, at once              (new)

the app's bell and page, one list:
   newer notifications  <- Pigeon's inbox, each shown with what the app's own row says
   older notifications  <- the app's own table, as before

read state          -> Pigeon decides; the row's read_at is a mirror of it
read in the app      -> Pigeon first, then the mirror (a row not yet paired is flagged and told once)
read in another app  -> Pigeon tells the app at once (signed inbox.read_changed); the list shows Pigeon's state
```

The app keeps writing every notification to its own table. That is the decision everything else rests on: digest emails, access rules, counters and anything else that reads the table keep working untouched, and switching Pigeon off again loses nothing.

## What Pigeon keeps, and what it does not

These limits shape the design. They describe Pigeon as it behaves with package 0.8.0. If you do not run Pigeon yourself, its operator is the one to ask when something here does not match.

| Fact | Consequence |
|---|---|
| Pigeon keeps a **title, a text, a link and an optional tag** per notification. Nothing else of yours. | The row's id travels in the link (and in `reference`), so the app finds its own row again and shows its own fields. |
| **History cannot be imported.** | Old notifications stay in the app's table and are read from there. A switch-over time separates the two. |
| A sent notification **cannot be edited**. | A row the app updates in place (a second comment folded into an unread one) is sent once. Another app keeps the first text; the app itself shows the row's latest text. |
| Only an **absolute `https://` link** survives. An `http://` one is dropped without an error; a relative one is refused. | Build links from a public https origin, also in local development. |
| A value **over a template's limit is refused, not cut**: 120 for a title, 500 for a text placeholder of a template made in the console (1800 for the generic template's body). | Clip in the app before sending. |
| Pigeon's `createdAt` is **when it was sent**, not when the thing happened. | Show the row's own time. |
| A notification is **listed a moment after it is accepted** (a worker delivers it). | A row that was just sent is shown from the table until Pigeon lists it. |
| A person's on/off choice is applied **after acceptance**, by the worker: the send answers `queued`, the message then fails as refused, and nothing reaches the inbox. | Never check the choice in the app, and do not read a send's answer as "delivered". An opted-out person simply stops getting new ones. |
| Pigeon **reports every read and unread** to the sender as a signed `inbox.read_changed` event, when it happens, if the endpoint asks for it. Order is not guaranteed. | Pigeon is the home of read state; the row's `read_at` is a mirror written from the event and from each listing. The app never tells Pigeon "read" because its row says so. |
| The inbox of the app's key also holds the **organisation's announcements**. | They appear in the app's bell: a visible addition. Say so in the plan. |
| Tags are optional, one per notification, `^[a-z][a-z0-9_-]{0,31}$`, never `none`. | Cockpit's default tabs are `mention`, `comment`, `task` and `approval`; everything else is under General. A tenant can have its own set: ask. |

## Decide these with the user first

Do not write code before these are settled. Give your recommendation with each; the defaults below are the ones the worked example ended with, after trying the alternatives.

| Decision | Recommended | Why |
|---|---|---|
| Keep the app's bell and page, or replace them with the package's bell? | Keep | No visible change, old links and history keep working. |
| When is a notification sent to Pigeon? | **At once, by whoever wrote the row**, with "the person's unsent rows are sent when they open the app" underneath as the safety net | People who go straight to another app (Cockpit) never open this one. A scheduled relay adds delay and a moving part. |
| Which notification kinds get which tag? | Only the ones that match Cockpit's tabs; the rest untagged | Tags are optional. A wrong tag is worse than none. |
| The switch-over time | The day of go-live, at 00:00 UTC | An earlier time re-sends old rows with "just now" times in other apps. |
| Show which notifications come from Pigeon? | No | It is an implementation detail. |
| Consent UI | One in-app switch on a settings page | Only what the app really sends through Pigeon. |
| Rows that were written before immediate sending was on | Leave them; they go when the person opens the app | Or send them in one sweep: the user's call, it reaches other people. |

## The rules

1. **Write first, send second, and never let the send fail the write.** A notification is an extra. Every send path catches everything and logs an id and an error code only.
2. **One id per person, everywhere:** the lower-cased email, through one helper, for sending and for reading. A mismatch delivers the message and leaves the bell empty.
3. **The key stays on the server.** `COMMUNICATION_API_KEY` can read anybody's notifications. No `NEXT_PUBLIC_` name, never in the browser, never logged. Code that cannot hold it (database hooks, sandboxed scripts) asks the app to send, naming ids only.
4. **The person comes from the app's own session,** never from a request's path, query or body.
5. **A row is sent once.** Its id makes the idempotency key, and a column on the row records that it was sent. Asking again sends nothing.
6. **Send only when a new row was written.** An update to an existing row is not a new notification.
7. **Parity is the acceptance test.** With the switch on, the bell must look as it did: same items, same order, same times, same read state, same links. Compare side by side with production before calling it done.
8. **Everything is behind one switch.** With the switch-over time unset the app behaves exactly as before, so every deploy up to go-live is safe and rollback is one variable.
9. **Pigeon decides who may be notified.** No opt-in or opt-out flag in the app, no check before sending, no switching a person back on.
10. **Changes to a shared backend are production changes.** Many apps share one data service between local and production. List read-only first, ask before every schema, hook or cron change, back up before replacing a script, and never delete a row you cannot place.
11. **Never see a secret.** The user adds keys and signing secrets to the deployment themselves. Do not print `.env` files, do not ask for a secret in chat.
12. **Anything you change in Pigeon or its package must suit every app.** Nothing app-specific there.

## Before you start

1. **Read the app's notification code end to end.** Find every writer of the table (app code, database hooks, crons, other services), everything that reads it (bell, page, digest emails, access checks, badges), the link format, and how "unread" and merging work. Count the writers: the work scales with them.
2. **The key and the address**, as in `add-pigeon-notifications` ("Before you start"): `COMMUNICATION_API_KEY` and `COMMUNICATION_URL`, for a **sub-tenant of its own** so the app has a bell of its own. `ping()` must show the scopes `messages:send`, `channels:read`, `inbox:read`, `inbox:write`, and for the settings page `recipients:read` and `consent:write`. A key issued with the default set has them all.
3. **Package version 0.8.0 or later.** It has what this skill needs beyond 0.6.0: `markUnread`, `list({ tag })` and the tag on each listed notification (0.7.0), and `onReadChanged` for the read-state event (0.8.0).
4. **A template with a link** for the app, made by an operator in Pigeon's console (Step 4). Without it the app can still send with `generic.notification`, but that one has no link.
5. **For the settings page's component:** React 19, Mantine 8 and `@tabler/icons-react` 3, the package's peer dependencies (item 1 of "Before you start" in `add-pigeon-notifications`). An app without them serves the same route and draws its own switch.
6. **Someone who operates Pigeon.** Making the template, registering the event endpoint and removing test messages need an operator's sign-in or access to Pigeon's own data. If that is not the user, find out who it is before you plan dates.

## Step 1: The plan and the impact, before any change

Write the plan for the user and wait for their go-ahead. Keep it short and in plain language; a mock-up of the bell before and after helps more than prose. It must say:

- what stays (table, bell, page, links, history, emails) and what is added (settings switch, announcements in the bell, notifications visible in other apps);
- every change to the backend, each one additive: one nullable column on the notifications table, and for writers that cannot hold the key, one small collection and one block in each script;
- what the user must do themselves: secrets in the deployment, the template, the event endpoint, anything on the backend's host;
- the breaking-change assessment: with the switch unset, none; with it set, list what a person can notice (see "What Pigeon keeps") and what you do about each;
- rollback: unset the switch-over time and redeploy.

## Step 2: Install, environment, the client

```bash
pnpm add @xtremax/pigeon
```

Environment, and for a build-time deployment such as AWS Amplify also the lines that copy them into `.env.production` (as in `add-pigeon-notifications`, Step 2). This skill adds three:

| Variable | What it is |
|---|---|
| `COMMUNICATION_URL`, `COMMUNICATION_API_KEY` | Pigeon's address and the app's key |
| `PIGEON_CUTOVER` | The switch-over time, ISO. **Unset = Pigeon is not used.** |
| `PIGEON_PUSH_SECRET` | Only when scripts outside the app write notifications: what they present to the push route. 32+ random characters. Unset = the route is not there. |
| `COMMUNICATION_EVENTS_SECRET` | The signing secret of the app's event endpoint in Pigeon. Unset = the route is not there. |
| The app's public address (`NEXT_PUBLIC_APP_URL` in the samples) | Whatever the app already uses for its own https origin. Links are built from it. |

Make the client lazily and let it be absent, so a deployment without the variables behaves as before instead of failing:

```ts
// lib/communication/client.ts
import { createCommunicationClient, type CommunicationClient } from '@xtremax/pigeon/client';
import { createInboxClient, type InboxClient } from '@xtremax/pigeon/inbox';

// A send gives up quickly: the action that caused the notification must not wait long for it.
const RETRY = { maxAttempts: 2, perAttemptTimeoutMs: 4000, totalTimeoutMs: 7000 };

let cached: { apiKey: string; client: CommunicationClient } | null = null;
/** Server only. `null` when Pigeon is not set up for this deployment. */
export function communication(): CommunicationClient | null {
  const apiKey = process.env.COMMUNICATION_API_KEY;
  if (!process.env.COMMUNICATION_URL || !apiKey) return null;
  if (cached?.apiKey !== apiKey) cached = { apiKey, client: createCommunicationClient({ apiKey, baseUrl: process.env.COMMUNICATION_URL, retry: RETRY }) };
  return cached.client;
}

let inboxOf: { client: CommunicationClient; inbox: InboxClient } | null = null;
export function inbox(): InboxClient | null {
  const client = communication();
  if (!client) return null;
  if (inboxOf?.client !== client) inboxOf = { client, inbox: createInboxClient(client) };
  return inboxOf.inbox;
}
```

Check the key once with `ping()` and `channels.list()` (the command is in `add-pigeon-notifications`, Step 3). Note the in-app channel's `key` (usually `in-app`) and the `clientId` (you need it in Step 8).

`personIdOf` and `resolvePerson` are exactly as in `add-pigeon-notifications`, Step 4.

## Step 3: The switch

```ts
// lib/communication/cutover.ts
/** The switch-over time. Unset or unreadable: Pigeon is not in use and the app behaves as before. Read on every call. */
export function pigeonCutover(): Date | null {
  const raw = process.env.PIGEON_CUTOVER?.trim();
  if (!raw) return null;
  const at = new Date(raw);
  return Number.isFinite(at.getTime()) ? at : null;
}
/** Whether a notification created at `createdAt` belongs to Pigeon. */
export function afterCutover(createdAt: string): boolean {
  const cutover = pigeonCutover();
  const at = new Date(createdAt).getTime();
  return cutover !== null && Number.isFinite(at) && at >= cutover.getTime();
}
```

Every function of this integration starts by asking it. Rows created before the time are never sent and are always read from the table.

## Step 4: The template, the link, the tags, and sending one row

Read `references/sending.instructions.md`. In short:

- An operator makes the app's template in Pigeon's console (`<app>.notification`: placeholders `title`, `body`, `link`; an in-app text; non-transactional; made live). Only a signed-in person can make a template, never the app's key: ask the user, and send one test notification afterwards.
- The link is the page the bell would open for that notification, as an absolute https address, **with the row's id in it** (`nid=<row id>`).
- `sendNotification(client, row)` clips the title and the text to the template's limits, sends with the app's template, falls back to `generic.notification` only when Pigeon says the template is not there, carries `reference: { notificationId: row.id }`, derives the idempotency key from the row id, treats `idempotency_conflict` as "already there", and never throws.

## Step 5: The outbox: record what was sent, and catch up

Add **one nullable timestamp column** to the notifications table (the worked example calls it `pigeon_relayed_at`). It is the only change to existing data, it is additive, and no existing row is touched. Then four functions, all in `references/sending.instructions.md`:

| Function | Who calls it |
|---|---|
| `pushCreated(response)` | App code, right after it writes rows, with the write's answer |
| `pushNotifications(ids)` | The push route, for callers that know the row ids |
| `pushUnsentForSubject(subjectId)` | The push route, for scripts that only know which record they wrote about |
| `pushUnsentFor(email)` | The list, when the person opens the app: the safety net |

What is sent is always read from the table by id. A caller names rows and can never supply text.

## Step 6: Every writer sends at once

- **App code that writes a notification:** call `pushCreated` after the write.
- **Writers that cannot hold the key** (database hooks, sandboxed scripts, another service): they call the app's push route, `POST /api/internal/notifications/push` with a bearer secret and `{ subject_id }` or `{ ids }`. Read `references/backend-scripts.instructions.md` before touching any script: it has the block to add, where the script finds the address and the secret, the rule "ask only when a new row was written", the allow-list a sandbox may need, how to probe the sandbox, and how to switch it on and off without a deploy.

Do the writers in two batches if there are many: the ones people watch most first, verify with a real notification, then the rest. Add a test that fails when a script writes a notification without the step, so the next script cannot be forgotten.

## Step 7: One list from two places

Read `references/combined-list.instructions.md`. The existing list route keeps its shape and gains a cursor:

1. Before the switch-over, or without Pigeon: the table, exactly as it was.
2. First page: send the person's unsent rows, read Pigeon's page, pair each item with the caller's own row through the id in its link, follow Pigeon's read state (the mirror, and the carry-over flag), show the row's fields and time. Items without a row (announcements, anything else) are shown as plain text.
3. When Pigeon's pages end, the table's rows older than the switch-over follow, leaving out any row already sent.
4. Mark read, mark unread and mark all go to Pigeon first, and change the row only when Pigeon took them (`references/read-sync.instructions.md`).
5. Addresses that name a notification (`?n=<id>`) keep naming the app's row id, so old links stay good.

## Step 8: Read state from other apps

Read `references/read-sync.instructions.md`. One route, `POST /api/communication/events`, built on `createEventHandler`, marks the app's row read when Pigeon reports `state: 'read'` for a message whose `reference.notificationId` is that row. An operator registers the route as the event endpoint of the app's key; Pigeon shows the signing secret once, to the user, who puts it in the deployment.

## Step 9: The on/off switch

A settings page with the package's own component, in-app only:

```ts
// app/api/communication/preferences/route.ts
import { createPreferencesClient, createPreferencesHandler } from '@xtremax/pigeon/preferences';
import { communication } from '@/lib/communication/client';
import { pigeonCutover } from '@/lib/communication/cutover';
import { resolvePerson } from '@/lib/communication/session';

export const dynamic = 'force-dynamic';

async function handle(request: Request): Promise<Response> {
  // Before the switch-over there is no choice to make here.
  const client = pigeonCutover() ? communication() : null;
  if (!client) return Response.json({ error: { code: 'not_connected' } }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return createPreferencesHandler({
    resolvePerson,
    client: createPreferencesClient(client),
    mediums: ['in_app'],
    // Recorded with every choice. Change it whenever the text beside the switch changes.
    evidence: { wordingVersion: '2026-11' },
    onError: (error) => console.error('[communication-preferences]', error instanceof Error ? error.name : 'unknown'),
  })(request);
}
export { handle as GET, handle as PUT };
```

```tsx
// the settings page (a client component, inside MantineProvider)
import { NotificationPreferences } from '@xtremax/pigeon/preferences-react';

<NotificationPreferences mediums={['in_app']} />
```

Link the page from the bell and from the notifications page (a gear). Show the switch only when the list's answer says Pigeon is in use; before that, say there is nothing to set yet. The package's peer dependency is Mantine 8; in the worked example the component was used on Mantine 7 and looked right in a browser test, which is one app's observation, not a promise: on an older Mantine check it in a browser before relying on it.

Everything else about consent is in `add-pigeon-notifications`, `references/consent.instructions.md`. One correction when you read it: it says a send to a person who opted out answers `failed`. With package 0.7.0 the first answer is `queued` and the refusal comes a moment later, from the worker. Either way the app does nothing about it.

What an opted-out person sees: no new notifications from this app, in its own bell or in any other app. The rows are still written, so anything else built on the table (a digest email) is unaffected. Say this beside the switch.

## Step 10: Tests

Write each test before the code it covers, and watch it fail first.

- **Send:** the template and variables; the title and text clipped to the template's limits; the fallback when the template is missing, and none for any other refusal; the tag per kind; the link is absolute https and names the row; `idempotency_conflict` counts as sent; a thrown error returns "not accepted" and logs no person, text or key.
- **Outbox:** nothing is sent before the switch-over or without the client; a row is sent once; only accepted rows get the sent mark; ids that are not ids are ignored.
- **Push route:** 404 without the secret, 401 with a wrong one (constant-time compare), 400 for a bad body.
- **List:** before the switch-over the answer holds the same notifications and the same count as the old one (plus `next`, and `pigeon: false`); item with a row shows the row's fields and time; read state follows the eleven cases of `references/read-sync.instructions.md`; a row sent a moment ago is shown; a relayed row is never shown twice; the cursor crosses from Pigeon's pages to the table's; Pigeon being away still shows the older ones.
- **Scripts:** run the real script source against an in-memory database: it asks once per event however many rows it wrote, nothing when it wrote none or only updated one, nothing while not set up, and a refused call changes nothing else. One test keeps the block identical in every script and fails when a script writes a notification without it.
- **Events route:** 404 without the secret, 401 for a bad signature, `inbox.read_changed` writes the mirror, an older change arriving after a newer one changes nothing, `message.state_changed` changes nothing.
- **Browser test:** the settings page shows the switch, the bell opens, an old `?n=` link still opens its notification.

Run the project's whole suite before calling a step done, not only the new files.

## Step 11: Go live, verify, roll back

Read `references/rollout.instructions.md`. The order matters:

1. Pigeon side ready (sub-tenant, key, in-app channel, template live; any Pigeon change deployed, app and worker).
2. The backend column added.
3. Deploy the app with the code and the key, **switch-over unset**. Nothing changes for anyone.
4. Register the event endpoint; the user adds its secret straight away (Pigeon gives up on an event after a few tries). Then tick **Read and unread** on the client's page, and run the one-time flagging of sent rows that are read.
5. Set `PIGEON_CUTOVER` to today 00:00 UTC and redeploy.
6. Compare the bell with how it looked before, and open the settings page.
7. Only then, for script writers: the push secret in the deployment, the allow-list, the scripts deployed (inert until switched on, so these three can come in any order), then switch them on, verify with one real event and time it.
8. Clean up test data. Tell the user what is still waiting to be sent.

Rollback at any point: unset `PIGEON_CUTOVER` and redeploy. For scripts alone: remove their one row (`off`).

## When it does not work

| What you see | Cause |
|---|---|
| Sent, but not in the bell | The person id differs between sending and reading, or the person switched the app off, or it was accepted a moment ago and is not listed yet. |
| The bell shows "just now" for old things | Pigeon's `createdAt` is shown instead of the row's time, or the switch-over time is earlier than go-live. |
| A notification shows twice | The table part does not leave out rows already sent. |
| Read ones come back unread | A row read in the app before it was paired was not flagged, or the one-time flagging at go-live was not run. |
| The notification has no link in another app | The link was not absolute https (dropped silently), or the generic template was used because the app's own template is missing or not live. |
| Every send answers `validation_failed` | The template key is wrong, the template is not live, it has no in-app text, or a variable is not one of its placeholders. `details[].code` says which (`template_not_found`, `template_no_variant`, ...). With the fallback in place you will not see the error, only notifications without a link. |
| `channel_unavailable` | The in-app channel is not on for the tenant, or the channel key is not the one `channels.list()` names. |
| Another app shows nothing for some people | Their rows were never sent: a writer has no send step, and they have not opened this app. Count rows after the switch-over with the sent mark empty. |
| A script's call never arrives | The sandbox may not call that host (an allow-list), the route is not deployed (no secret in the deployment), or the secret differs. Probe from inside the sandbox. |
| The push route answers 404 | `PIGEON_PUSH_SECRET` is not in the running deployment. Build-time deployments need a redeploy after adding it. |
| The events route answers 401 | The secret is not the endpoint's current one, the body was parsed before verifying, or the clock is off by more than five minutes. |
| Pigeon's operator sees alerts about undelivered events | The endpoint is registered but the route answers 404 or 5xx. Deploy the secret, or pause the endpoint until you can. |
| A send is refused with `too_long` | The title or text is over the template's limit. Clip before sending. |
| "Unread" made in another app turns read again | The app still tells Pigeon "read" because its row says so. Follow the rule of `references/read-sync.instructions.md`: only a flagged row is told, once. |
| A mark in the app says it was not taken | Pigeon could not be reached, and the item is known. Nothing changed in either place; try again. |

## Reference

| File | Read it when |
|---|---|
| `references/sending.instructions.md` | Making the template, the link and the tags; `sendNotification`; the outbox functions; the push route |
| `references/backend-scripts.instructions.md` | A database hook, sandboxed script or other service writes notifications and cannot hold the key |
| `references/combined-list.instructions.md` | Building the one list, the cursor, read/unread, keeping the bell identical |
| `references/read-sync.instructions.md` | The events route, registering the endpoint, what is and is not reported |
| `references/rollout.instructions.md` | Local testing against a shared backend, go-live order, verification, cleaning up test data, rollback |
| `references/worked-example.instructions.md` | You want to see how one real app mapped onto all of this, and what went wrong on the way |
