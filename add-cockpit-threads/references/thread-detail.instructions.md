# The thread: what the app sends and answers

One builder makes both shapes: **Thread Detail v1**, sent with each notification and stored by Pigeon (the copy), and **Thread Detail v2**, the live answer to a read (and after an action), which adds what the person may do. Write v2 as v1 plus the live fields, from the same function, so the copy and the live thread never disagree in what they show. A thread the app flags as completable is answered live as **Thread Detail v3**: v2 plus the flag, from the same function again.

## Contents

- The fields (v1)
- The live fields (v2)
- The live fields (v3)
- `ref`, `link` and `focus`
- Text: Markdown and mentions
- Who may be mentioned
- Making it fit
- Sending it with a notification
- Checking it

## The fields (v1)

Every object is strict: a field not listed is refused. Times are ISO 8601. Links are absolute `https://`, at most 2,048 characters.

| Field | Required | Rules |
|---|---|---|
| `v` | yes | `1` |
| `ref` | yes | The thread's id in the app, `^[A-Za-z0-9_.:-]{1,200}$`. Pigeon sends it back in every request |
| `kind` | yes | 1 to 40 characters, shown as a label: `Bug`, `Comment`, `Task` |
| `title` | yes | 1 to 200 |
| `asOf` | yes | When the app built this detail |
| `status` | no | `{ label` (1 to 40), `tone` }: `open`, `progress`, `waiting`, `done`, `closed`, `neutral` |
| `author` | no | `{ name` (1 to 80), `email` (lower case, or null) }: who started the thread |
| `createdAt` | no | When the thread started |
| `belongsTo` | no | `{ type, title }`: the project, page or space it is in |
| `description` | no | 1 to 5,000, Markdown |
| `quote` | no | 1 to 500: the passage a comment is about, as plain text |
| `link` | no | The thread's page in the app, for this recipient |
| `attachments` | no | At most 20 of `{ name, link, type: 'image' \| 'file' }` |
| `activity` | no | At most 50 entries, oldest first |
| `activityTotal` | no | How many entries there are in all, at least the number sent |
| `focus` | no | The id of the entry the notification is about (Cockpit scrolls to it) |

An entry of `activity`:

| Field | Rules |
|---|---|
| `id` | `^[A-Za-z0-9_.:-]{1,128}$`: the comment's own id, because actions name it as `target` and `parent` |
| `type` | `comment` or `event` (a status change, an assignment) |
| `parent` | A comment's parent id, or null. An event has none |
| `author` | As above, or null |
| `text` | 1 to 5,000 for a comment, at most 300 for an event. Markdown |
| `at` | When it happened |
| `label` | 1 to 30: `Edited`, `Closing note` |
| `attachments` | At most 5, as above |

## The live fields (v2)

`v: 2`, everything of v1, and:

| Field | Where | Rules |
|---|---|---|
| `reactions` | comment | At most 20 of `{ emoji, count ≥ 1, mine, names` (at most 10) `}`, each emoji once |
| `can` | comment | `edit`, `delete`, both, or left out: what **this person** may do with **this comment** in the app |
| `editedAt` | comment | When it was last edited, or null. Do not count the save right after writing: use the same grace as the app's own "edited" mark (a few seconds to a minute) |
| `actions` | thread | Any of `comment`, `reply` and `react`, or none. `reply` only with `comment` |
| `mentionable` | thread | At most 1,000 `{ id, name }`; only with `comment` |
| `emojis` | thread | At most 60, the app's own reaction set; only with `react` |
| `attach` | thread | `{ maxFiles` 1 to 3, `maxBytes` at most 4 MB, `accept` (media types or extensions), `onEdit` (optional: pictures on an edit too) `}` or null; only with `comment` |

Cockpit honours `actions`, `can`, `mentionable`, `emojis` and `attach` **only in a live answer**. The copy sent with a notification may be v2 but its offers are ignored, so send v1 there and keep it small.

Work out each offer from the same rules the app's own view uses, for this person, now:

- `actions`: `comment` when the app shows them a comment box on this thread; `reply` too when its comments take replies (a comment with a parent, shown under it), so Cockpit shows Reply on each comment and sends that comment's id as `parent`; `react` when it lets them react. Leave `reply` out when the app's comments are flat: Cockpit then offers no Reply, and the person answers in the box below the thread, mentioning whom they answer. A thread that only informs (a page shared with them) offers nothing.
- `can`: per comment, exactly as the app shows its own edit and delete buttons. For example: `edit` on one's own comments and `delete` on one's own or to a moderator, never on the thread's first comment; or, where the data service's policies decide, what the person's own policies allow (see `adapter.instructions.md`).
- `attach`: only when the app can store files now (leave it out when the file store is not configured).
- `attach.onEdit`: true only when the adapter takes `files` and `remove` on an `edit`. Then give each of a comment's attachments the `id` the app holds it by (a file id), so Cockpit can name one to remove.

## The live fields (v3)

Only for a thread the app flags as completable (SKILL.md, "Marking a thread done"), only while the app's switch is on, and only in a live answer: `v: 3`, everything of v2, and:

| Field | Where | Rules |
|---|---|---|
| `completion` | thread | `{ state: 'open' \| 'done' }`: the app flags this thread as completable for this person, and says whether what it is about is done. Left out: not completable |
| `actions` | thread | v2's, plus `'complete'`: each action once, at most 4. `'complete'` only while `completion.state` is `open` |

- Offer `'complete'` only while the thread is open **and** this person may mark it done under the app's own rules (the check behind the app's own done button). A done thread keeps `completion: { state: 'done' }` and drops `'complete'`; a person who may not complete it gets the state without the offer. `threadCheck` refuses `'complete'` without an open `completion`, and `completion` on a v2.
- Work out `state` from the record's own done field (for example a completion time that is set), never from `status`. `status` stays as it was: the two are independent.
- Every thread the app does not flag stays v2, as before, whatever its status. A v3 without `completion` is valid too, but v2 says the same to more callers.
- Live answers only. The detail sent with a notification stays v1 or v2: a send with `v: 3` is refused.
- Pigeon passes a v3 answer on only to a caller that sends `X-Thread-Detail-Max: 3` (a Cockpit that offers **Mark as done**). To any other it hands the same thread as v2, with `completion` and `'complete'` removed, so that caller keeps it live with replies and reactions. The app never sees the header and answers the same either way.

The shared example of a flagged, open thread is `@xtremax/pigeon/fixtures/thread-detail-v3.example.json`.

## `ref`, `link` and `focus`

- **`ref`** is what links the notification to its thread: Pigeon keeps it and asks the app about it, and nothing else. A live answer must carry exactly the `ref` of the request. Choose it so the app finds the thread again from `ref` alone: `feedback:<item id>`, `comment:<first comment id>`, `page:<page id>`. Parse it with a strict pattern and refuse anything else as `not_found`. A thread whose first comment is its id must be the first comment: refuse a reply's id.
- **`link`** opens the thread in the app for this person. When people see the same thread on different pages (for example staff on a dashboard, everyone else on a page of their own), build it per person. It must be `https://`, also in local development; build it from the app's public origin, never from the request.
- **`focus`** is the entry the notification is about: the comment that mentioned the person, the reply to them. It must be an entry you send. A live answer is the same for every notification of the thread, so both apps send `focus: null` there.

## Text: Markdown and mentions

Text is this comment Markdown, which Cockpit's editor writes too:

`**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `[label](https://…)`, lists starting `- ` or `1. `, quotes starting `> `, fenced code blocks, single newlines as line breaks, and mentions **`@[Name](user:<id>)`**. No HTML (Cockpit shows it as text) and no underline. Pigeon checks the length and that the text is not blank, not the Markdown itself.

Translate in both directions with one pair of functions, tested together:

- **Out (app to thread):** keep what the subset has; turn an image into its description, a link that is not `https` into its words, a heading into its words; drop a rule line; keep code blocks exactly. Mentions in the app's own form become `@[Name](user:<id>)`, where `<id>` is the same id the app puts in `mentionable`.
- **In (thread to app):** mentions back into the app's form, and the rest as the app stores it. An app that stores this same Markdown has nearly nothing to do here. An app with its own markup converts both ways, with a `toMarkup` / `fromMarkup` pair that round-trips its mentions.
- **What the thread cannot carry** (a picture inside a comment's body, an embed): show a placeholder such as `[picture]` going out, and on an `edit` put the original parts back (see `adapter.instructions.md`, "edit"). Otherwise an edit from Cockpit silently deletes them.

The app's own mention notifications keep working unchanged as long as "in" produces exactly what the app's editor would have stored.

## Who may be mentioned

`mentionable` is **everyone the app's own mention picker would offer this person on this thread**, in full, at most 1,000, as `{ id, name }`, never an email. Cockpit filters it as the person types, so a partial list means people the person can mention in the app cannot be mentioned from Cockpit. Use the very function the picker uses (the search behind it, with the same scope rules, for example what a guest may see). Put the thread's participants first, then the people of its page or project, then the rest; include or leave out the person themself as the picker does. Clip names to 80 characters and collapse white space.

## Making it fit

Both shapes hold at most **50 entries**. A copy is at most **32 KB** as JSON; a live answer at most **256 KB**. Fit both, the live answer too: one over 50 entries fails `threadCheck`, and Cockpit shows the copy. Fit in this order, and keep the focus and the comment it answers:

1. Drop the oldest entries beyond 50, then while it is over the size.
2. Shorten long texts with "…", in steps: 2,000, 1,000, 500, 200, 80 characters.
3. Last, drop the attachments (the app's page shows them too).
4. If a copy still does not fit, send the minimal one: `v`, `ref`, `kind`, `title` and `asOf` only. Never send none: a notification without a detail has no `ref`, and Cockpit can never show its thread live.

Set `activityTotal` to the full count so Cockpit can say "and 12 earlier". Write this once, as a pure function of about 40 lines (`fitDetail(detail, maxBytes)`), and call it with 32 KB for a copy and 256 KB for a live answer; test it with a thread of 200 long comments.

## Sending it with a notification

The detail must never delay the notification much, and never lose it. When the full one cannot be built in time, fall back to the minimal one, so the notification still has its `ref`.

The code below fits an app with its own notification rows (`migrate-notifications-to-pigeon`, whose `sendNotification` and `NotificationRow` it extends). An app without rows (level 1) sends from its `notify()` helper (`add-pigeon-notifications`, Step 7): build the detail there, per recipient, from the record the notification is about, and add it to the same `client.messages.send` request, with the same timeout and the same retry without `detail` when Pigeon refuses it.

```ts
// lib/communication/notify.ts (beside sendNotification)
import { CommunicationError } from '@xtremax/pigeon/client';
import type { ThreadDetail } from '@xtremax/pigeon/thread';

const DETAIL_WAIT_MS = 5000;

/** The least a detail can be: enough for Pigeon to keep the `ref`, so Cockpit can still ask for the live thread. */
const minimalDetail = (row: NotificationRow): ThreadDetail => ({ v: 1, ref: refOf(row), kind: kindOf(row), title: row.title.slice(0, 200) || 'Notification', asOf: new Date().toISOString() });

/** The thread a row is about, for its recipient, or null when it is about none: never throws, never waits past 5 seconds. */
export async function detailFor(row: NotificationRow): Promise<ThreadDetail | null> {
  if (!row.subject_id || process.env.PIGEON_ACCEPTS_DETAIL !== 'true') return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), DETAIL_WAIT_MS); });
    // buildDetail fits it to 32 KB, and answers null when even the fitted one is too large.
    return (await Promise.race([buildDetail(row, row.recipient_email), late])) ?? minimalDetail(row);
  } catch (error) {
    console.error('[communication] detail of', row.id, 'not built:', error instanceof Error ? error.message : 'unknown');
    return minimalDetail(row);
  } finally {
    clearTimeout(timer);
  }
}

/** Refused for its detail: a field out of shape, or a Pigeon that does not take `detail` yet. */
export const detailRefused = (error: unknown): boolean =>
  error instanceof CommunicationError &&
  error.code === 'validation_failed' &&
  error.details.some((d) => (d.field ?? '').split(/[.[]/)[0] === 'detail' || d.code === 'unrecognized_keys');
```

In `sendNotification`, add `detail` to the request when there is one; when the send throws and `detailRefused(error)`, send the same request again without it (nothing was created by the refused request, so the same idempotency key is free). Log the row id only, never the text or the person.

- The detail is **per recipient**: their link, their focus, and only what they may see. Build it for each recipient, never once for all.
- It is **in-app only** and refused on an audience send.
- `PIGEON_ACCEPTS_DETAIL` is the switch: on once the Pigeon the app sends to takes `detail` (every Pigeon with thread actions does). It lets the app deploy first.
- A row that is updated after it was sent (a second comment folded into an unread one) is not sent again; Cockpit's live read shows the current thread anyway.
- `refOf(row)` and `kindOf(row)` are the same functions the full builder uses, so the minimal detail names the same thread.
- Notifications already sent without a detail (before this was deployed, or while the switch was off) keep no `ref`, and Cockpit shows them without a thread for good. Say so in the plan.

## Checking it

```ts
import { parseDetail, threadCheck } from '@xtremax/pigeon/thread';

expect(parseDetail(copy)).not.toBeNull();    // a copy: v1 or v2, at most 32 KB
expect(threadCheck(live)).not.toBeNull();    // a live answer: v2 or v3, at most 256 KB, what the route sends
```

Test the builder against the shared examples (`@xtremax/pigeon/fixtures/thread-detail-v2.example.json`, and the v3 one for a flagged thread) and against the app's own largest real thread. Keep the builder pure (records in, detail out) and the loading apart, so most tests need no data service.
