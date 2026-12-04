# Read state: Pigeon decides, the app's column is a mirror

A notification can be read in three places: the app's own bell, another app that shows the person all their notifications (Cockpit), and, for the app's own bookkeeping, the row in the table. They must agree, because the row's read state usually drives other things: a digest email that lists unread ones, a rule that folds new activity into an unread notification.

The rule: **a notification's read state has one home at a time.**

- **Not sent to Pigeon** (older than the switch-over, or read before it was sent): the row is the home, as before. No other app lists it.
- **Sent to Pigeon:** Pigeon's state is the home. The row's `read_at` is a **mirror**: written from what Pigeon answered or reported, never sent back to Pigeon, and never shown in place of Pigeon's answer when Pigeon answered.
- **One exception, the carry-over.** The person reads a sent row in the app at a moment when the app cannot name its item in Pigeon (it is not listed yet, or the row is older than what the list reads). The app marks the row and sets a flag on it, `pigeon_read_pending`. The next listing that pairs the row tells Pigeon "read", once, and clears the flag. Only something the person did in the app sets the flag; a write that came from Pigeon never does.

## Contents

- The columns
- The paths
- Marking, in the app
- The events route
- Registering the endpoint in Pigeon
- What Pigeon reports
- Tests

## The columns

These are the level 2 fields of the standard data model (`integrate-with-pigeon/references/data-model.instructions.md`, and `integrate-with-pigeon/data-model/level-2.spec.json` for the exact definitions).

Add three, beside the sent mark the outbox already writes:

| Column | Holds |
|---|---|
| `pigeon_item_id` (text, empty) | The item's id in Pigeon's inbox, written whenever a listing pairs the row with its item, or an event names it. With it, a mark goes straight to Pigeon by id. |
| `pigeon_read_pending` (true or false, false) | The carry-over flag. |
| `pigeon_read_changed_at` (time, empty) | When the mirror was last set from Pigeon: the change's own time for an event, the time of the call for a listing or a mark. An event older than it is ignored. |

At go-live, one run sets `pigeon_read_pending` on every sent row that is read. That carries every read made before go-live into Pigeon, once.

## The paths

| Where it was changed | What makes the others agree | When |
|---|---|---|
| In another app, read or unread | Pigeon's `inbox.read_changed` event to the app's events route writes the mirror | At once, for every change |
| In another app, and the person then opens this app | The list shows Pigeon's state and writes the mirror where it differs | At once, on that list |
| In the app, the item's id known | The app calls Pigeon first, then writes the mirror | At once |
| In the app, before the row could be paired | The row is marked and flagged; the next listing that pairs it tells Pigeon once | When the row is first listed from Pigeon |

For each item a listing pairs with a row:

| `pigeon_read_pending` | Item | The list shows | The app does |
|---|---|---|---|
| set | unread | read | Marks the item read in Pigeon. Clears the flag only if Pigeon took it; otherwise it tries again at the next listing. |
| set | read | read | Clears the flag. |
| not set | any | the item's state | Writes the mirror if it differs: `read_at` is the item's `readAt`, or empty. |

In every case it writes `pigeon_item_id` if that is empty. Writes to the row are a best effort and never change what is shown. **A row that says read with an item that says unread is shown unread, and Pigeon is told nothing, unless the flag is set.** That is what keeps an "unread" made in Cockpit unread here.

## Marking, in the app

- **The item's id is known** (it came with the list as `pg:<id>`, or it is in `pigeon_item_id`): call Pigeon first (`markRead` or `markUnread` with the app's key).
  - Pigeon takes it: write the mirror and clear the flag.
  - Pigeon answers `not_found`: Pigeon no longer holds the item. The row is its own home again: mark the row and empty `pigeon_item_id`.
  - Anything else (a timeout, an error): change nothing, and answer that it was not marked. There is no state where the app says read and Pigeon says unread.
- **The row was sent and its item is not known:** mark the row. For a read, set `pigeon_read_pending`; for an unread, clear it.
- **The row was never sent:** mark the row, as before.

**Mark all read:** Pigeon's read-all first, to its end (`remaining` 0). If it completes, mark every unread row of the person. If it fails, mark only the rows that were never sent, and answer that the rest were not marked.

**What the person sees when a mark is not taken.** A mark the person asked for ("mark as read", "mark all") says it was not taken. A read made on the way (clicking a notification through to its page) fails quietly: the page opens, and the notification stays unread in both places.

Apart from the flag, a mark is never kept for later: a queue of marks would be a second place that knows a read state.

## The events route

```ts
// app/api/communication/events/route.ts
import { createEventHandler } from '@xtremax/pigeon/events';
import { mirrorFromPigeon } from '@/lib/communication/outbox';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.COMMUNICATION_EVENTS_SECRET;
  // Without the secret the route is not there.
  if (!secret) return new Response(null, { status: 404 });
  const handler = createEventHandler({
    secret,
    // The read-state event covers the first read too: nothing else follows from message.state_changed.
    onEvent: async () => undefined,
    onReadChanged: async (event) => {
      const reference = event.reference;
      const id = reference && typeof reference === 'object' && !Array.isArray(reference) ? (reference as Record<string, unknown>).notificationId : null;
      if (typeof id === 'string') await mirrorFromPigeon(id, { itemId: event.itemId, readAt: event.read ? event.readAt : null, changedAt: event.changedAt });
    },
  });
  try {
    return await handler(request);
  } catch (error) {
    // The row was not updated: answer a failure so Pigeon sends the event again.
    console.error('[communication-events]', error instanceof Error ? error.message : 'unknown');
    return new Response(null, { status: 503 });
  }
}
```

```ts
// lib/communication/outbox.ts
/**
 * Pigeon reported a change of a notification's read state. The mirror follows it, unless the row already holds a newer
 * change: events can arrive out of order. A write from Pigeon never sets the carry-over flag, and clears it.
 */
export async function mirrorFromPigeon(rowId: string, change: { itemId: string; readAt: string | null; changedAt: string }): Promise<void> {
  if (!isId(rowId) || !Number.isFinite(Date.parse(change.changedAt))) return;
  const at = new Date(change.changedAt).toISOString();
  await patchRows(
    { _and: [{ id: { _eq: rowId } }, { _or: [{ pigeon_read_changed_at: { _null: true } }, { pigeon_read_changed_at: { _lt: at } }] }] },
    { read_at: change.readAt ? new Date(change.readAt).toISOString() : null, pigeon_item_id: change.itemId, pigeon_read_pending: false, pigeon_read_changed_at: at },
  );
}
```

**On the Buildpad Engine, check that this write works with your account before you rely on it.** `patchRows` is a batch
update by `?filter=` (the filter on the address, the changes as the body; a `{ query, data }` body is refused with 400).
The Engine refuses a batch update by filter to an account that is not an administrator (403), so an app whose service
account is not one answers every `inbox.read_changed` with a 5xx, and Pigeon sends it again until it gives up (seen in
production, 2026-12-01). Write the one row instead, with the Engine's conditional write, which checks the condition under the row's
lock:

```ts
const condition = { _or: [{ pigeon_read_changed_at: { _null: true } }, { pigeon_read_changed_at: { _lt: at } }] };
const res = await asSystem('PATCH', `/items/${COLLECTION}/${rowId}?condition=${encodeURIComponent(JSON.stringify(condition))}`, changes);
// 200 written; 409 the row already holds this change or a newer one; 404 the row is gone. Throw on anything else.
if (!res.ok && res.status !== 409 && res.status !== 404) throw new Error(`writing ${rowId} answered ${res.status}`);
```

What `createEventHandler` does for you, and what it leaves to you:

- It reads the **raw** body and verifies `X-Communication-Signature` (`v1=<HMAC-SHA256 of "<timestamp>.<raw body>">`) with `X-Communication-Timestamp`, within five minutes. A bad or missing signature answers 401. Do not read or parse the body before handing the request over.
- It answers 204 for an event type or version it does not know, and for a type whose function is not given.
- It answers 204 only after `onReadChanged` returned. When it throws, the handler **throws a `CommunicationError`**: catch it and answer a 5xx, as above. Pigeon sends the event again after a failure, with growing waits, **eight times by default**. After that it marks the event undelivered and alerts Pigeon's operator. The next listing still brings the mirror in line.
- `secret` may be an array. During a rotation Pigeon signs with two secrets for 24 hours; pass both and either matches.
- The event carries the message's `reference` exactly as it was sent. That is why `sendNotification` puts `{ notificationId: row.id }` there. Treat it as untrusted shape: check it is an object and the id is a string, and let `mirrorFromPigeon` check the id's form.

The route has no session and must not be behind the app's sign-in. If the middleware redirects unauthenticated `/api/*` calls, exclude it. The signature is its protection.

## Registering the endpoint in Pigeon

Each API client (key) has at most one event endpoint. Registering it is an operator action through Pigeon's admin API with a signed-in session. **A person does this themselves**, because Pigeon shows the signing secret once and it must not pass through an agent or a chat. If the user does not operate Pigeon, they ask its operator to register the address and hand them the secret safely.

The steps:

1. Open Pigeon's console in your own browser and sign in. The account must be allowed to manage API clients in the app's tenant.
2. Open the browser's developer tools, Console tab, and run (with your own values):

```js
const r = await fetch('/api/admin/v1/api-clients/<client id>/endpoint', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', 'X-Comm-Tenant': '<tenant key>', 'X-Comm-Subtenant': '<sub-tenant key>' },
  body: JSON.stringify({ url: 'https://<the app>/api/communication/events' }),
});
console.log(r.status, await r.json());
```

3. A success prints `201` and `{ data: { ..., secret } }`. `data.secret` starts with `whsec_`. Copy it now: it is not shown again.
4. Put it in the app's deployment as `COMMUNICATION_EVENTS_SECRET` and redeploy.
5. On the API client's page in the console, under "Events it asks for", tick **Read and unread** (`inbox.read_changed`). Until it is ticked, Pigeon sends no read-state events.

Where the values come from: the client id is `clientId` in the answer of `ping()` with the app's key, and is also shown in the console under the API client's details. The tenant and sub-tenant keys are `tenantKey` and `subKey` in the same answer. Leave `X-Comm-Subtenant` out for a key at tenant level.

| Answer | Cause |
|---|---|
| 403 | The account may not manage API clients there |
| 404 | No such client in that tenant and sub-tenant |
| 422 | The address was refused: it must be a public `https` address (so a local deployment cannot receive events) |
| The secret was lost | `POST` to the same path ending `/endpoint/rotate`, no body. The old secret keeps working for 24 hours. |

The other operations on the same path: `GET` shows the endpoint without its secret, `PATCH` with `{ "status": "paused" }` or `"active"` pauses and resumes it, `DELETE` removes it.

Timing: from the moment it is registered, Pigeon sends an event for every state change of every message the key sends. Until the secret is deployed the route answers 404, and each of those events is retried and then given up on, with an alert to Pigeon's operator. So register the endpoint when the secret can go into the deployment within minutes, not days before. To stop events later, **pause the endpoint** (`PATCH` with `paused`); do not just remove the secret.

The variable is `COMMUNICATION_EVENTS_SECRET`, with an S, everywhere: Pigeon's documentation, its console and every skill use this name.

## What Pigeon reports

- `inbox.read_changed` for **every** change of one of the app's notifications, read or unread, whatever made it: the app's own key, Cockpit, a read-all. It carries `itemId`, `messageId`, `reference`, `read`, `readAt` and `changedAt`. Nothing is sent when nothing changed, and nothing for an announcement. Order is not guaranteed: keep the newer `changedAt`.
- A change made **through the app's own key** is reported too. The mirror already holds it; the write is harmless.
- `message.state_changed` is still sent, with `state` `read` once for the first read. Once the app asks for `inbox.read_changed` it acts on that one only; return early for every `message.state_changed`.
- A `failed` event with reason category `policy_refused` means Pigeon refused the message when it came to deliver it. The person's own choice is reason code `policy_refused.consent_opted_out`; the same category also covers an erased person, a template that is no longer available and content that turned out too long. For the person's choice, do nothing: no retry, no other route, no flag in the app. The others are worth a log line.

## Tests

Sign test requests the way Pigeon does: `v1=` plus the hex HMAC-SHA256 of `<timestamp>.<raw body>` with the secret, in `X-Communication-Signature`, and the timestamp (seconds) in `X-Communication-Timestamp`. Then, for the route: no secret is 404; a wrong signature is 401 and the row is untouched; the table update throws and the route answers 503.

Replace any "read in either place" cases with these:

| # | Case | Expected |
|---|---|---|
| 1 | Read in Cockpit | The app shows read; the mirror is written. |
| 2 | Read anywhere, then unread in Cockpit | The app shows unread. Pigeon is not called to mark anything. The mirror is cleared. |
| 3 | Read in Cockpit and reported by an event before the app ever listed it, then unread in Cockpit | As 2: the event's write does not set the flag. |
| 4 | Read in the app, Pigeon takes it | Pigeon is called before the row is written. |
| 5 | Read in the app, Pigeon times out or errors | The row is unchanged; the route says it was not marked. |
| 6 | Read in the app, Pigeon answers `not_found` | The row is marked; `pigeon_item_id` is emptied. |
| 7 | Unread in the app | As 4 and 5, for unread. |
| 8 | Read in the app when the item's id is not known | The row is marked and flagged. At the next listing that pairs it Pigeon is told once and the flag is cleared. A later unread in Cockpit stays unread. |
| 9 | Mark all read, Pigeon fails part way | Only the rows that were never sent are marked; the answer says so. |
| 10 | Pigeon away | The list shows the mirror's state; a mark on a row whose item is known is not taken. |
| 11 | A row that was never sent | Listed and marked as before. |

And one for the event: a read and an unread of one item that arrive in the wrong order leave the mirror at the newer of the two.
