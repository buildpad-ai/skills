# The adapter: answering reads and applying actions

`lib/communication/thread-adapter.ts` holds the two functions the events route registers. They are thin: they find the person and the thread, decide access as the app's own screens decide it, and call the app's own comment, reaction and file code. If you find yourself writing a second "add comment" here, stop and lift the app's existing one into a function that takes a person.

## Contents

- The shape of the adapter
- Finding the person
- Deciding access without a session
- Two ways of acting
- Acting with a service account
- Each action
- Marking done
- The repeat rule, and two copies at once
- Refuse or throw
- Notifications
- Tests

## The shape of the adapter

```ts
// lib/communication/thread-adapter.ts
import 'server-only';
import type { ThreadActionRequest, ThreadDetailV2, ThreadDetailV3, ThreadReadRequest, ThreadRefusal } from '@xtremax/pigeon/thread';

const REF = /^feedback:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const refuse = (refused: ThreadRefusal['refused']): ThreadRefusal => ({ refused });
const isRefusal = (v: unknown): v is ThreadRefusal => typeof v === 'object' && v !== null && 'refused' in v;

/** The person and the thread as the app's own screens would decide them, or a refusal. Throws when it cannot tell. */
async function accessOf(request: ThreadReadRequest | ThreadActionRequest) {
  const id = REF.exec(request.ref)?.[1]?.toLowerCase();
  if (!id) return refuse('not_found');
  const person = await personOf(request.person);       // below
  if (isRefusal(person)) return person;
  const thread = await loadThreadFor(person, id);      // the app's own access check
  return thread ?? refuse('not_found');
}

/** thread.read_requested: the thread as the person may see it now. Writes nothing, marks nothing read. */
export async function readThread(request: ThreadReadRequest): Promise<ThreadDetailV2 | ThreadDetailV3 | ThreadRefusal> {
  const access = await accessOf(request);
  if (isRefusal(access)) return access;
  const detail = await buildLiveDetail(access);       // thread-detail.instructions.md: v2, or v3 when flagged; fitted to 50 entries and 256 KB
  // Pigeon accepts only an answer about the thread it asked for: echo its ref exactly (the id above was lower-cased).
  return { ...detail, ref: request.ref };
}

/** thread.action_requested: one action of the person, with the app's own functions and rules. */
export async function applyThreadAction(request: ThreadActionRequest): Promise<{ accepted: true } | ThreadRefusal> {
  const access = await accessOf(request);
  if (isRefusal(access)) return access;
  switch (request.action) {
    case 'comment':  return addReply(access, request);  // with request.actionId and request.files
    case 'react':    return setReaction(access, request.target, request.emoji, request.on);
    case 'edit':     return editComment(access, request.target, request.text);
    case 'delete':   return deleteComment(access, request.target);
    case 'complete': return completeThread(access);      // only if the app flags threads; otherwise leave it to default
    default:         return refuse('not_supported');     // an action this app does not take: keep this line
  }
}
```

Every request also carries `requestId`, `requestedAt`, `via` (`cockpit`) and `test`. Log `requestId` and the outcome when something fails, never the text or the email.

## Finding the person

Pigeon names the person by the **lower-case email** of whoever is signed in to Cockpit. There is no token.

- Look the user up by that email exactly as the app's sign-in would (lower-cased on both sides).
- Refuse an unknown email (`not_found`), an account that is not active (`not_permitted`), and a service or system account (`not_permitted`): a thread is never read or written as one.
- When the app's people can have two accounts with one email, pick the one its own screens would; do not guess.

## Deciding access without a session

The answer to every read and every action is what the app's **own view** would show or allow this person, now. Write it by calling the app's own access function with the person, not by re-implementing it. Three rules:

1. **Never more.** When a rule cannot be applied here (it needs a value only a session has), apply the stricter reading.
2. **`not_found` when they cannot see it.** Whether to tell "does not exist" from "not yours" is the app's choice; answering `not_found` for both means nobody can probe for threads. Use `not_permitted` for "can see it, may not do this".
3. **Throw when you cannot tell.** If the data service does not answer, throw. Answering a refusal would tell Cockpit the thread is gone.

**The tenant.** In a multi-tenant app the request names no tenant. Find the record from `ref` first (put the tenant in the `ref` if the id alone does not find it), take the tenant from the record, and decide the person's access inside that tenant only: their roles there, never a role they hold in another tenant. For example: find the item, read its scope field, and count only the person's roles with exactly that scope.

The two shapes this takes:

- **The app's server decides.** It has a server function that loads the record for a user id and returns their role (for example `loadPage(id, userId)`), and lists comments with `canComment` and `canModerate` for that user. The adapter calls them with the person's id, and that is the whole access check.
- **The data service decides.** People reach a record through two doors. Those who wrote it, were mentioned, assigned or shared it reach it through the app's own lookup for "my items", run with the service account. Staff work on a dashboard with **their own token**, so the data service's policies decide what they may do. Without a token the adapter resolves that chain itself (next sections).

## Two ways of acting

| | As the person | Service account, then attribute |
|---|---|---|
| When | The app's screens call server functions that take a user id (`addCommentOp({ userId }, …)`, the same ones its MCP route calls) | The app's screens write with the person's own token, so the data service's permission rules are the only access rules |
| Access | The same functions decide | Resolve the person's rights from their roles and policies (below) |
| Who is the author | The app's functions set it (inside, the insert may itself be written by the server credential with the author set right after) | The adapter writes with the server credential, then sets the author field to the person |
| Risk | Low: nothing new decides | The resolution must match the data service's own; when unsure, less |

Both use the app's server-side credential underneath (SKILL.md, "Before you start"); what differs is **who decides** what the person may do: the app's own functions, or a resolution of the data service's rules written for this. Prefer the first. If the app has only routes that read a session, lift their bodies into functions that take `{ userId }` and call those from both the route and the adapter; the app's own tests then prove both.

## Acting with a service account

Only for an app whose permission rules live in the data service. Resolve them in one module of its own:

1. The person's roles **in the thread's own tenant** (`daas_user_roles` with that exact scope). Policies attached to the user directly are not tenant-scoped: leave them out.
2. The policies of those roles (`daas_access`), and whether any has `admin_access`.
3. The permission rows of those policies (`daas_permissions`) on the thread's collection (`read`) and the comments collection (`create`, `update`, `delete`), OR-merged as the data service merges them.
4. A row with no filter allows everything. A row with a filter is applied by asking the data service for the thread (or its comments) **with that filter added**, after filling in `$CURRENT_USER`, `$CURRENT_ROLE`, `$CURRENT_ROLES`, `$CURRENT_POLICIES` and `$NOW`. A filter that names any other `$` value denies that row.
5. A filter on `create` checks the row being written and cannot be asked about beforehand: only an unfiltered `create` counts.
6. Anything that cannot be read throws.

The result is `{ comment: boolean, edit: Set | 'all', delete: Set | 'all' }`, which feeds both the offers (`actions`, `can`) and the checks before each write.

Then write as the service account and **attribute**: set `user_created` (or the app's author field) to the person right after the insert, in the same function. If the attribution is refused, delete the comment and fail the write; never leave a reply that shows the wrong author. A repeat that finds an unattributed reply of its action attributes it, or throws. Prove on a test tenant first that the data service lets the service account set the author field.

## Each action

**`comment`**: check `actions` includes `comment` for this person; `parent` must be a comment of this thread (null: the app's default, for example a top-level comment, or a reply to the first comment). If the app's comments do not take replies it does not offer `reply`, and it refuses any `parent` that is not null as `invalid_input`: never write it as a plain comment, which would lose what it answers; translate the text in (`thread-detail.instructions.md`); store the files (`pictures-and-files.instructions.md`); write once per `actionId` (next section).

**`react`**: `on: true` sets the emoji, `on: false` removes it. Never toggle: a repeat must not undo itself. Refuse an emoji the app does not offer as `invalid_input`, a comment not in this thread as `not_found`.

**`edit`**: the person's `can` on that comment must include `edit`. Change the text only. Put back what the thread cannot carry: keep the pictures of a comment's body (`keepPictures`), because Cockpit shows them as `[picture]` and never sends them back.

With pictures on an edit (`attach.onEdit: true`, and an `id` on each of the comment's attachments), the edit may also carry `files` and `remove`. Refuse them as `invalid_input` when the app does not offer `onEdit`. Otherwise check the files as for a reply, store them, and write the text and the comment's new attachments (its current ones without those named in `remove`, then the new files) in **one** write, as the app's own edit does. An id in `remove` that is no longer on the comment is already removed: ignore it. When the result would hold more pictures than the app keeps on one comment, refuse as `invalid_input` and remove the files just stored. Remove stored files too when the write fails.

**`delete`**: the person's `can` must include `delete`. A comment that is already gone is **accepted** (a repeat after a lost answer). A comment the app never lets anyone delete from here (for example the thread's first comment) is `not_supported`.

## Marking done

`complete` carries no fields: it names the thread (`ref`) and the person. An app that flags no thread leaves it to `default`, which answers `not_supported`. One that does writes `completeThread(access)` with the same flag and the same "may complete" check the read uses to offer it, and answers in this order:

1. The thread is not flagged as completable (another kind, a record without a done state), or the app's switch is off: `invalid_input`, nothing written.
2. The record no longer exists, or the person can no longer see it: `not_found`.
3. It is already done: accepted, nothing written. This is also what a repeat after a lost answer finds, or a request that someone else beat to it.
4. The person may not mark it done under the app's own rules: `not_permitted`, nothing written.
5. Otherwise apply it as the person, with the app's own write (the function its own done button calls, so its hooks, activity and notifications run as there), and map the store's errors as for the other actions ("Refuse or throw"): 403 `not_permitted`, 404 `not_found`, another 4xx `invalid_input`, 5xx and network errors thrown.

A repeated request writes once. Cockpit sends the same request again only after "not delivered", and step 3 answers it. Where the store allows, also make the write conditional on the record still being open (for example a filter on its done field being empty), so that two copies arriving together still write it once. After an accepted `complete` the package reads the thread again: the read must show `completion: { state: 'done' }` and no `'complete'`.

There is no reopen: done is final in Cockpit, and reopening stays in the app. Notify others as the app does when someone marks it done there, and never the person who acted.

## The repeat rule, and two copies at once

Cockpit sends a reply again with the **same `actionId`** after "not delivered". The app holds a `comment` once per `actionId` for at least 24 hours, with the unique column `cockpit_action_id`:

1. Before writing, look for a comment with this `actionId` in this thread. Found and by this person: answer `{ accepted: true }` and write nothing, store no files. Found and by another real person: `not_permitted`. Found but its author not set yet (a service-account write in progress): throw.
2. Write with `cockpit_action_id` set.
3. If the write fails, look again: two copies arrived together and the unique column let one through. Answer as in 1. Only if there is still none is the failure the write's own.
4. If files were stored for a write that did not become this request's comment, remove them.

`react`, `edit`, `delete` and `complete` state the wanted result, so they are safe to repeat as they are. An `edit` with `files` is the exception: a repeat after "not delivered" adds its pictures again, and the person removes the copy in the next edit. Hold it once per `actionId` where the app can record one.

## Refuse or throw

| The app | Return / do | Cockpit shows |
|---|---|---|
| Did it | `{ accepted: true }` | The new thread |
| Will never do it for this person | `{ refused: … }` | Why, final |
| Could not find out (data service away, timeout) | `throw` | "Not delivered", Send again |

Map the app's own errors once: a 404 is `not_found`; 401 or 403 `not_permitted`; any other 4xx `invalid_input`; 5xx and network errors are thrown. It is five lines.

## Notifications

Reading marks nothing read and notifies nobody. For an action, notify other people exactly as the app does for the same act in the app (a mention, a reply to their comment), and **never the person who acted**, including when they mention themself. In the app itself keep whatever the app did before: people may want self-mentions made in the app to keep notifying them, and a change to shared mention code can break that unless it is scoped to relayed actions.

So the notify code needs to know that an action came from Cockpit:

- **Notifications written by the app's server code:** run the app's functions inside an `AsyncLocalStorage` context (`asRelayedAction({ actionId }, () => addCommentOp(…))`), and let the notify code ask `relayedAction()`.
- **Notifications written by database hooks**, which cannot see the request: they read the comment's `cockpit_action_id` and skip the author only when it is set.

## Tests

Call the route as Pigeon does: the body as text, signed with HMAC-SHA256 over `<timestamp>.<raw body>`.

```ts
import { createHmac, randomUUID } from 'node:crypto';
import { POST } from '@/app/api/communication/events/route';

const SECRET = 'test-events-secret';
process.env.COMMUNICATION_EVENTS_SECRET = SECRET;

export function pigeonRequest(body: Record<string, unknown>): Request {
  const raw = JSON.stringify({ requestId: randomUUID(), version: 1, requestedAt: new Date().toISOString(), via: 'cockpit', test: true, ...body });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `v1=${createHmac('sha256', SECRET).update(`${timestamp}.${raw}`).digest('hex')}`;
  return new Request('http://localhost/api/communication/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Communication-Timestamp': timestamp, 'X-Communication-Signature': signature, 'X-Communication-Event-Id': randomUUID() },
    body: raw,
  });
}

it('reads a thread for someone who may see it', async () => {
  const res = await POST(pigeonRequest({ type: 'thread.read_requested', ref: `feedback:${item.id}`, person: 'ana@example.com' }));
  expect(res.status).toBe(200);
  const { detail } = await res.json();
  expect(detail.v).toBe(2);
});

it('holds a reply once per actionId', async () => {
  const actionId = randomUUID();
  const reply = { type: 'thread.action_requested', ref: `feedback:${item.id}`, person: 'ana@example.com', actionId, action: 'comment', text: 'Checking now.', parent: null };
  await Promise.all([POST(pigeonRequest(reply)), POST(pigeonRequest(reply))]);
  expect(await commentsWithActionId(actionId)).toHaveLength(1);
});
```

Test the adapter's functions directly as well, with the data service stubbed, for the role cases and the "throws when it cannot tell" cases. The full list of what to cover is Step 6 of the skill.

If the app flags threads as completable, add one test per role the app has (at least one who may mark it done, one who may see it but not complete it, and an administrator if the app has one):

- The read gives each role `completion` with the record's state, and `'complete'` in `actions` only to a role that may complete it, only while open. A thread the app does not flag answers v2; with the switch off, every thread answers v2.
- `complete` from a role that may: the record is done once, written as the person, and the answer's thread shows `done` without `'complete'`.
- `complete` on a record that is already done: accepted, and nothing written (count the writes in the stub).
- `complete` from a role that may not: `not_permitted`, nothing written. On a thread not flagged, or with the switch off: `invalid_input`. On a deleted record: `not_found`.
- A store failure during the write throws, and never answers a refusal.

To try the same cases against the running app, send `--action complete` with `scripts/send-thread-request.mjs` (`go-live.instructions.md`, "Try it locally").
