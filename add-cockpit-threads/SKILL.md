---
name: add-cockpit-threads
description: Let people read and answer an app's threads from Cockpit - reply with Markdown and @mentions, react, edit and delete their own comments, attach files and see picture thumbnails, mark flagged threads done - by sending a thread detail with each Pigeon notification and answering Pigeon's signed thread.read_requested and thread.action_requested with @xtremax/pigeon (createEventHandler, readThread, applyThreadAction, threadCheck). Written from the apps that run it in production. Use this whenever the user wants "reply from Cockpit", "comment box / emoji / reactions in the Cockpit inbox", "Cockpit should show our comments live", "thread detail", "Thread Detail v2", "act across apps", "mentions in Cockpit", "mark as done from Cockpit", "complete a task from Cockpit", or asks why Cockpit shows a notification's thread read-only or "no longer available", even if they do not name this skill. The app must already send its notifications through Pigeon (add-pigeon-notifications or migrate-notifications-to-pigeon).
user-invokable: true
---

# Threads in Cockpit

> This copy was taken from `@xtremax/pigeon` 0.12.2. Pigeon's repository is the source: `npx @xtremax/pigeon add-skill` in a project installs the package's own copy over this one, which is how a project gets a newer skill.

A person opens one of the app's notifications in Cockpit and sees the thread it is about **as the app holds it now**, with a reply box, reactions, and edit and delete on their own comments. Everything they do is applied by the app, with the app's own code and access rules, as if they had done it in the app. Apps with feedback items and with page comments do this in production; `references/worked-examples.instructions.md` describes the two shapes they took and what went wrong on the way.

## How it works

```
the app sends a notification ──► Pigeon ──► Cockpit's Inbox
   with `detail`: the thread, a copy for that recipient (Thread Detail v1, at most 32 KB)

the person opens it in Cockpit
   Cockpit ──GET thread──► Pigeon ──signed thread.read_requested──► the app's events route
                                     ◄── Thread Detail v2: the thread now, and what this person may do
                                         (v3 when the app flags the thread as completable)
   Cockpit shows a loader, then the live thread (with the reply box) or, if the app did not answer in time,
   the stored copy, read-only. A `not_found` or `not_permitted` refusal shows "no longer available";
   `invalid_input` or `not_supported` on a read shows the copy, read-only.

the person replies, reacts, edits or deletes
   Cockpit ──POST action──► Pigeon ──signed thread.action_requested──► the app applies it as the person
                                     ◄── accepted + the thread again (the package calls readThread for you)

the person chooses Mark as done (only where the app offered `complete`) and confirms
   Cockpit ──POST action complete──► Pigeon ──signed thread.action_requested──► the app marks it done as the person
                                     ◄── accepted + the thread again, now done
```

The app owns the thread and is its only writer. Pigeon checks that the notification is the person's, relays, and keeps one audit row per action without its content. Cockpit stores nothing.

## Before you start

- The app sends its notifications through Pigeon already, with `@xtremax/pigeon` 0.8.1 or later (`@xtremax/pigeon` 0.10.0 or later to let people mark a thread done). If not, do `integrate-with-pigeon` first.
- The app has, or now gets, the events route `POST /api/communication/events` with `COMMUNICATION_EVENTS_SECRET` (Step 5). An app at level 1 (a bell, no rows of its own) usually has none yet: add it here.
- Install `zod` 4: `@xtremax/pigeon/thread` needs it.
- Know which **server credential** the adapter writes with. Pigeon sends no session, so the adapter reads and writes with the app's own server-side credential, the one its server code already uses for work no person signed in for (for example a service account's key or a service token). It stays on the server, in a variable whose name does not start with `NEXT_PUBLIC_`. It needs to find a user by email, read the thread, its comments and reactions, write comments, reactions and files, and set a comment's author field; with the service-account pattern also read roles, policies and permissions. If the app has no such credential, ask the app's owner for one before going further: without it nothing here can work.
- Know the **tenant**. A request names only the thread (`ref`) and an email. In a multi-tenant app, take the tenant from the record the `ref` names (for example a scope or tenant field on the record), or put it in the `ref`, and look the person and their access up **inside that tenant**, never across all of them.
- Read the app's own thread screens before writing anything: how a comment is written, who may write, edit, delete and react, how mentions are stored and picked, which files a reply takes, how pictures are shown, and which notifications a new comment causes. Everything below reuses those, never a second copy of them.

## Decide these with the user first

| Decision | Recommended | Why |
|---|---|---|
| What is a thread, and its `ref` | `<kind>:<id>` of the thing people comment on, e.g. `feedback:<item id>`, `comment:<first comment id>` | Stable, parseable back to the record, matches `^[A-Za-z0-9_.:-]{1,200}$` |
| How an action is applied | **As the person**, through the server functions the app's own screens call with a user id | The app's rules apply untouched. Only when the app's screens write with the person's own token (so the data service's policies decide) does it need the service-account pattern; see `references/adapter.instructions.md` |
| What Cockpit offers | Exactly what the person's own view in the app offers, per comment and per thread | Offering more is a security bug; offering less is a visible difference |
| Files on a reply | The app's own reply types, at most 3, 4 MB together | Pigeon relays them as base64 in the request |
| Pictures in the thread | Thumbnails through signed links | An app address behind a session shows nothing in Cockpit |
| Threads that offer nothing | Fine: a share or an announcement can be readable only | Return no `actions` |
| Threads people can mark done | Only what the app holds with a done state its own screens set (a task), flagged per person, behind the app's own switch | Optional. The app decides it; Cockpit and Pigeon never infer it ("Marking a thread done") |

## Step 1: The fields, before any code is deployed

1. On the comments table: **`cockpit_action_id`**, text, **unique**, empty. It holds a reply once when Cockpit sends it again (Step 4). It is the level 3 field of the standard data model (`integrate-with-pigeon`, `data-model/level-3.spec.json`).
2. If the app has its own notification rows and has not done read state yet: the mirror columns of `migrate-notifications-to-pigeon`, `references/read-sync.instructions.md`.
3. If comments are written by a service account and attributed afterwards: confirm the data service lets the service account set the author field (`user_created`). Prove it once on a test tenant.

Add them in the data service first and deploy after. Code that writes a field that does not exist fails every reply. On a data service shared with production, look at what a schema tool would change before you apply it.

## Step 2: Send the thread with each notification

Each in-app notification about a thread carries `detail`: the thread as **that recipient** sees it at the moment of sending, in the shape Thread Detail v1, at most 32 KB. Cockpit falls back to it whenever the app cannot answer live.

**The detail is also what links the notification to its thread.** Pigeon keeps the detail's `ref` with the notification and asks the app about that `ref` only. A notification sent without a detail gets no live thread until a detail is attached to it. So when the full detail cannot be built or does not fit, send a minimal one (`v`, `ref`, `kind`, `title`, `asOf`) rather than none. Notifications sent before this step was deployed get theirs from a one-time backfill (SDK 0.9.0): for each old row, `communication.messages.attachDetail({ idempotencyKey, detail })` with the key you sent it with (rebuild it with `deriveIdempotencyKey` exactly as at the send) and the detail you would send today. A thread is never replaced (`already`), so running it again changes nothing. Do a dry run first, a few calls at a time, and skip a row whose thread is gone.

Read `references/thread-detail.instructions.md`: the fields, `ref`, `link`, `focus`, making it fit, text as Markdown, mentions, pictures, and the rule that the detail never delays or loses a notification.

## Step 3: Answer a read

`readThread(request)` gets `{ ref, person }` (a lower-case email) and returns the thread as that person may see it now, as **Thread Detail v2**: v1 plus, per comment, `reactions`, `can` and `editedAt`, and on the thread `actions`, `mentionable` (everyone the app's picker offers, up to 1,000), `emojis` and `attach`. A thread the app flags as completable is **Thread Detail v3** instead ("Marking a thread done"). Or `{ refused: 'not_found' | 'not_permitted' | 'invalid_input' | 'not_supported' }`.

The answer's `ref` must be **exactly** `request.ref`, character for character: Pigeon treats any other `ref` as no answer, and Cockpit shows the copy. Echo `request.ref` rather than rebuilding it from the record. Fit the answer to 50 entries and 256 KB as well.

It marks nothing read, and it must answer within Pigeon's **8 seconds**, cold start included: load in parallel, and never one request per comment.

Every request carries `test: true` when the notification was sent as a test message. Answer it like any other; it is there so the app can leave such requests out of its own figures. See `references/thread-detail.instructions.md` for the v2 fields and `references/adapter.instructions.md` for finding the person and deciding access without a session.

## Step 4: Apply an action

`applyThreadAction(request)` gets the same plus `actionId` and one of:

| `action` | Fields | The app |
|---|---|---|
| `comment` | `text`, `parent` (a comment id where the app offers `reply`, otherwise null), `files` (0 to 3) | Writes a comment by the person (a reply to `parent` when it is set), stores the files as its own attachments, holds it once per `actionId`. An app whose comments are flat refuses a `parent` as `invalid_input` |
| `react` | `target`, `emoji`, `on` | Sets that emoji on (`true`) or off (`false`); never toggles |
| `edit` | `target`, `text`, and with `attach.onEdit` `files` (0 to 3) and `remove` (attachment ids) | Changes the text, keeping what Cockpit cannot show; with `attach.onEdit`, also adds the files and takes off the attachments named |
| `delete` | `target` | Deletes; already gone is accepted |
| `complete` | none | Marks what the thread is about done, as the person, with the app's own write; already done is accepted. Cockpit sends it only where the app offered it; refuse it on any other thread as `invalid_input` ("Marking a thread done") |

It returns `{ accepted: true }` or a refusal. When the app **could not tell** (the data service did not answer), it **throws**: Cockpit then says "not delivered" and offers Send again with the same `actionId`, which the unique column makes harmless. A refusal is final for the person; a throw is "try again". After an accepted action the package calls `readThread` itself and returns the new thread, so the read must see the write at once (no cache).

Notify other people exactly as the app does for the same act made in it, and never the person who acted. Read `references/adapter.instructions.md` for the whole adapter, both ways of acting, the repeat rule and the races, and `references/pictures-and-files.instructions.md` for files and picture links.

## Step 5: The route

```ts
// app/api/communication/events/route.ts
import { createEventHandler } from '@xtremax/pigeon/events';
import { threadCheck } from '@xtremax/pigeon/thread';
import { applyThreadAction, readThread } from '@/lib/communication/thread-adapter';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.COMMUNICATION_EVENTS_SECRET;
  if (!secret) return new Response(null, { status: 404 });
  const handler = createEventHandler({
    secret,
    onEvent: async () => undefined,       // keep what the route already does with message.state_changed
    onReadChanged: async () => undefined, // keep the read mirror, if the app has one
    readThread,
    applyThreadAction,
    threadCheck,                          // without it both thread requests are answered "not supported"
  });
  try {
    return await handler(request);
  } catch (error) {
    console.error('[communication-events]', error instanceof Error ? error.message : 'unknown');
    return new Response(null, { status: 503 });
  }
}
```

What the package answers for you: a thread is `200`; `not_found` `404`; `not_permitted` `403`; `invalid_input` and `not_supported` `422`; a thread that fails the v2 or v3 check, or a function that throws, `500`. Pigeon reads a `500` or a late answer on a read as "not reachable" (Cockpit shows the stored copy) and on an action as "not delivered". A `204` (a function or `threadCheck` not given) is "not supported": the copy on a read, a final refusal on an action.

Pigeon itself checks the shape of each action before relaying it (a UUID `actionId`, text not blank and at most 5,000 characters, ids of the entry pattern, exactly one emoji, file names of 1 to 200 characters, valid base64, the count and the size). Check them again in the app anyway: the app is the one that writes.

## Step 6: Tests

At least these, in the app's own test runner (`references/adapter.instructions.md`, "Tests", has the helper that signs a request as Pigeon does):

- A read for a person who may see the thread returns v2 (or v3, when flagged) that passes `threadCheck`; for one who may not, `not_found` or `not_permitted`; for an unknown or inactive email, a refusal; for a malformed `ref`, `not_found`.
- `actions`, `can`, `mentionable`, `emojis` and `attach` match what the app's own view offers that person (one test per role the app has).
- Each action applied as the person, with the author being the person; one the person may not do refused; an action on a thread that offers nothing refused `not_supported`.
- The same `comment` twice with one `actionId` leaves one comment, also when the two arrive together; files are not stored twice.
- A file of a type not offered, over the size, or whose bytes are not what its type says: refused, nothing stored.
- A data-service failure during an action throws (the route answers 500), and never answers a refusal.
- A read and an action leave every notification's read state as it was.
- The person who acted is not notified; others are, as for the same act in the app.
- If the app flags threads as completable: per role, `completion` and the `complete` offer on the read, and each answer of the `complete` case (`references/adapter.instructions.md`, "Tests").

## Step 7: Go live

Read `references/go-live.instructions.md`. In short: fields, deploy, then a Pigeon operator registers the app's events endpoint if it has none (on the API client's page in the console, under **Events address**), ticks **Thread reads** and **Thread actions** on the app's API client, a Pigeon admin grants **Act across apps** to the tenant's Cockpit key, a tenant admin tests the key again in Cockpit, and you run the live checks with the user signed in. To stop, untick the two types: Cockpit goes back to the stored copies, and nothing needs undoing.

To let people mark threads done, the Pigeon the app answers must accept Thread Detail v3 first, and only then do you turn on the app's own switch. Turning the switch off returns those threads to v2, live with replies and reactions.

You can try the route before any of that with `scripts/send-thread-request.mjs`, which signs a request exactly as Pigeon does (see `references/go-live.instructions.md`, "Try it locally").

## Marking a thread done

Optional, and only for what the app holds with a done state that its own screens set (a task, say). The app flags such a thread **per person**, Cockpit shows **Mark as done** on it, and the app applies it as the person, as when they mark it done in the app. It needs `@xtremax/pigeon` 0.10.0 or later and a Pigeon that accepts Thread Detail v3.

A task reaches Cockpit as a notification like any other: send it tagged `task`, so it lands on the Inbox's task tab, with its thread `detail`. There is nothing else to build for Cockpit, no task list or second API: the notification and its thread are the task there.

- **Flagging.** In the live answer, a flagged thread is **Thread Detail v3** with `completion: { state: 'open' | 'done' }`: `done` when the record is done in the app, otherwise `open`. The flag says the thread is completable and whether it is done; it may differ from one person to another, and from one record of a kind to another. Every thread the app does not flag stays v2, exactly as before.
- **Offering `complete`.** Put `'complete'` in `actions` only while `completion.state` is `open` **and** this person may mark it done under the app's own rules (the check behind the app's own done button). A done thread keeps its flag and drops `'complete'`, and Cockpit shows it as done; a person who may not complete it sees the state and no offer. `threadCheck` refuses `'complete'` without an open `completion`.
- **Never from the status.** Whether a thread is completable is the app's call, never inferred from its kind or its `status`: a thread that shows "Resolved" is not completable unless the app flags it. `status` stays what it was, independent of `completion`.
- **Applying it.** The `complete` case of `applyThreadAction`: not flagged is `invalid_input`, not found `not_found`, already done accepted with nothing written, not permitted `not_permitted`, otherwise the app's own write as the person (`references/adapter.instructions.md`, "Marking done"). Reopening stays in the app: there is no action for it.
- **Only live.** v3 is a live answer only; the detail sent with a notification stays v1 or v2. Pigeon passes v3 on only to a Cockpit that asks for it, and the same thread as v2 to any other, so an older Cockpit keeps it live with replies and reactions (`references/thread-detail.instructions.md`, "The live fields (v3)").
- **Behind the app's own switch.** Answer v3 only while the app's owner has it on (an environment variable such as `PIGEON_THREAD_COMPLETE=true`), and turn it on only once the Pigeon the app answers accepts v3: an older Pigeon reads a v3 answer as no answer, and Cockpit shows the copy. Off, every thread is v2 again and a `complete` is refused `invalid_input` (`references/go-live.instructions.md`).

## When it does not work

| What you see in Cockpit | Likely cause |
|---|---|
| The copy, read-only, never the live thread | The two types are not ticked; the app has no events endpoint registered; the notification was sent without a `detail` (so it has no `ref`); the route answers 204 (no `threadCheck`, or no `readThread`); the read takes over 8 seconds; the answer's `ref` is not exactly the request's; the answer fails the v2 or v3 check, for example over 50 entries (the route logs nothing for that: call `threadCheck` on your own answer in a test, or run `scripts/send-thread-request.mjs --check`); or the read refused `invalid_input` or `not_supported` |
| Every action is refused "not supported" | The route answers 204 for actions: `applyThreadAction` is not given, or `threadCheck` is missing |
| The copy only on the first open after a deploy | A cold start past 8 seconds. Make the read faster; it is not a Pigeon setting |
| Live, but no reply box | The Cockpit key cannot act: grant **Act across apps**, then test the key again in Cockpit. Or `actions` is empty for this person |
| A comment box but no Reply on each comment | The app does not offer `reply`. Add it beside `comment` only if the app's comments take replies (`references/thread-detail.instructions.md`) |
| A reply made in Cockpit shows in the app as a plain comment | The app ignores `parent`. Either store it as a reply and offer `reply`, or leave `reply` out and refuse a `parent` as `invalid_input` |
| "No longer available" for someone who can see it in the app | `readThread` refuses: the email does not match the app's user (case, a second account), or the access check is stricter than the app's own view |
| A reply is "not delivered" every time | The action throws: a missing field (Step 1), the service account may not write, or the request takes over 10 seconds (20 with files) |
| Send again made two comments | `cockpit_action_id` is missing, not unique, or not checked before writing |
| A reply shows the wrong author in the app | It was written by a service account and the author was not set (`references/adapter.instructions.md`, "Acting with a service account") |
| A mention shows as `@[Name](user:…)` in the app | Mentions were not translated to the app's own form |
| Pictures are broken in Cockpit | Their links need the app's session: sign them (`references/pictures-and-files.instructions.md`) |
| The copy, read-only, ever since the switch for marking done went on | The Pigeon the app answers does not accept Thread Detail v3 yet, so it reads every v3 answer as no answer. Turn the switch off until it does |
| No **Mark as done** on a thread the app flags | It is done already; this person may not complete it, so `actions` has no `complete`; the app's switch is off; or the Cockpit is older and gets the thread as v2 |
| **Mark as done** refused as not valid | The `complete` reached an instance of the app whose switch is off, or a thread it does not flag |
| The person who acted got a notification | The app's notify code does not know the action came from Cockpit; see "Notifications" in `references/adapter.instructions.md` |

## Reference

| File | Read it when |
|---|---|
| `references/thread-detail.instructions.md` | Building the detail sent with a notification (v1) and the live thread (v2, or v3 when flagged as completable): every field, the limits, Markdown and mentions, making it fit |
| `references/adapter.instructions.md` | Writing `readThread` and `applyThreadAction`: finding the person, access without a session, the two ways of acting, marking done, the repeat rule, notifications, tests |
| `references/pictures-and-files.instructions.md` | Replies with files, and showing pictures of the thread in Cockpit |
| `references/go-live.instructions.md` | Switching it on (and marking done after Pigeon), the live checks, trying it locally, switching it off |
| `references/worked-examples.instructions.md` | You want to see the two shapes an adapter takes, end to end, and what went wrong |
| `scripts/send-thread-request.mjs` | Sending a signed read or action to a running app |

The schemas, limits and types are in `@xtremax/pigeon/thread`; an example thread is `@xtremax/pigeon/fixtures/thread-detail-v2.example.json`, and a flagged one `@xtremax/pigeon/fixtures/thread-detail-v3.example.json`. Use them instead of a copy of your own.
