# One list from two places

The app's bell and notifications page keep their route and their item shape. Behind the route, newer notifications are read from Pigeon and older ones from the app's own table. This file is how to do that so nobody can tell.

## Contents

- Why read from Pigeon at all
- The item the list answers
- The algorithm
- The code
- Read, unread, mark all
- The unread count
- Filters
- What makes the bell look different, and the fix for each
- The interface
- Known limits

## Why read from Pigeon at all

The app has every row, so it could keep listing its own table and treat Pigeon as a copy for other apps. Read the newer ones from Pigeon anyway, for three reasons:

- **Consent is applied there.** A person who switched the app's notifications off gets nothing new in Pigeon's inbox. A list read from the table would keep showing them.
- **Read state lives there too.** A notification read in another app is read.
- **Announcements** of the organisation arrive in the same inbox.

The table still supplies everything the app knows that Pigeon does not: the kind, what the notification is about, its latest text, and when it really happened.

## The item the list answers

Keep the existing item and add two optional fields. Old clients ignore them.

```ts
export interface NotificationItem {
  /** The row's id for a notification from the table; `pg:<Pigeon's item id>` for one read from Pigeon. */
  id: string;
  kind: string;
  title: string;
  snippet: string | null;
  subject_id: string | null;
  read_at: string | null;
  created_at: string;
  /** The app's own row behind a notification read from Pigeon, when it has one. */
  row_id?: string | null;
  /** For a notification without a row of ours: where it leads, as an absolute https address, or null. */
  link?: string | null;
}

export const PIGEON_ID_PREFIX = 'pg:';
/** What names a notification in an address (`?n=`): the app's own row when there is one, so a link stays good. */
export const urlIdOf = (n: Pick<NotificationItem, 'id' | 'row_id'>): string => n.row_id ?? n.id;
```

The list's answer gains `next` (the cursor of the following page, or null) and `pigeon` (whether newer notifications are read from Pigeon here, which is what the settings page asks to decide whether to show its switch).

## The algorithm

```
no switch-over time, or no client   ->  the table, exactly as before

cursor "l:<time>" (or the old `before=` parameter)
                                    ->  the table's rows older than min(time, switch-over), not already sent

otherwise (first page, or cursor "p:<Pigeon's cursor>")
  first page only: send this person's unsent rows (pushUnsentFor), remember the ids just sent
  read Pigeon's page
  pair each item with the caller's OWN row, by the id in the item's link
  follow Pigeon's read state for every pair (read-sync.instructions.md): the mirror, the carry-over flag, pigeon_item_id
  show: with a row     -> the row's kind, text, subject and created_at; read as Pigeon says (read if the row is flagged)
        without a row  -> plain text from Pigeon (an announcement, or anything else)
  add rows that were just sent and are not listed by Pigeon yet
  sort this page newest first, by the time shown
  Pigeon has more pages  ->  next = "p:<its cursor>"
  Pigeon is finished     ->  fill the rest of the page from the table; next continues the table
```

Pigeon's notifications are all newer than the table's (the switch-over separates them), so the list is Pigeon's pages first and the table's after, and one opaque cursor says which of the two a page continues.

## The code

The table functions are the app's own. Five it already has in some form: `listNotifications`, `countUnread`, `markRead`, `markUnread`, `markAllRead`. What changes:

- `listNotifications` and `countUnread` gain an option, `notInPigeon`, which adds "sent mark is empty" to the filter.
- `countUnread` also takes `before`, to count only rows older than a time.
- One is new: `getOwnNotifications(email, ids)` answers the rows with those ids **that belong to that email** and nothing else.
- Two more write the read-state columns of `read-sync.instructions.md`: `setMirror(email, id, fields)` writes `read_at`, `pigeon_item_id`, `pigeon_read_pending` and `pigeon_read_changed_at` on the caller's own row, and `rowsByItem(email, itemIds)` answers the caller's rows by their `pigeon_item_id`.

The sample also uses the app's own `NotificationItem` and `PIGEON_ID_PREFIX` (above), its page sizes `DEFAULT_PAGE` and `MAX_PAGE`, and `isId` (whatever recognises a row id). Import them from where the app keeps them.

```ts
// lib/communication/feed.ts
import type { InboxNotification } from '@xtremax/pigeon/inbox';
import { inbox as pigeonInbox } from './client';
import { pigeonCutover } from './cutover';
import { notificationIdOfLink } from './links';
import { pushUnsentFor } from './outbox';
import { personIdOf } from './person';
import { tagOf } from './tags';

export interface FeedPage { notifications: NotificationItem[]; unread: number; next: string | null; pigeon: boolean }
export interface FeedQuery { limit?: number; cursor?: string | null; before?: string | null; unread?: boolean; kinds?: string[] }

const PIGEON_CURSOR = 'p:';
const TABLE_CURSOR = 'l:';

const clamp = (limit: number | undefined): number => Math.min(Math.max(limit ?? DEFAULT_PAGE, 1), MAX_PAGE);
const isoOrNull = (value: string | null | undefined): string | null => (value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null);
const tableCursor = (rows: NotificationItem[], asked: number): string | null => (rows.length === asked && rows.length > 0 ? `${TABLE_CURSOR}${rows[rows.length - 1]!.created_at}` : null);

/** The one tag that stands for these kinds in Pigeon, when there is one. The kinds are checked again on what comes back. */
function tagForKinds(kinds: string[] | undefined): string | undefined {
  if (!kinds || kinds.length === 0) return undefined;
  const tags = new Set(kinds.map(tagOf));
  const [only] = tags;
  return tags.size === 1 && only ? only : undefined;
}

/** A Pigeon notification as the bell shows it: with the app's row when it has one, as plain text when it has none. */
function shown(item: InboxNotification, row: NotificationItem | undefined): NotificationItem {
  // Pigeon decides. The one exception is a row the person read here before it could be paired (the carry-over flag).
  const read_at = item.read ? (item.readAt ?? item.createdAt) : row?.pigeon_read_pending ? (row.read_at ?? item.createdAt) : null;
  const id = `${PIGEON_ID_PREFIX}${item.id}`;
  if (row) return { ...row, id, row_id: row.id, read_at, link: null }; // the row's own created_at: when it happened
  const announcement = item.kind === 'announcement';
  return { id, row_id: null, kind: announcement ? 'announcement' : 'general', title: item.title, snippet: item.body, subject_id: null, read_at, created_at: item.createdAt, link: item.link };
}

type Paired = { item: InboxNotification; row: NotificationItem | undefined };

async function withRows(email: string, items: InboxNotification[]): Promise<Paired[]> {
  const ids = items.map((item) => notificationIdOfLink(item.link));
  // Only the caller's own rows are answered, so a link that names someone else's row shows nothing of it.
  const rows = new Map((await getOwnNotifications(email, ids.filter((id): id is string => id !== null))).map((row) => [row.id.toLowerCase(), row]));
  return items.map((item, i) => ({ item, row: ids[i] ? rows.get(ids[i]!) : undefined }));
}

/**
 * Follows Pigeon's read state for every pair (read-sync.instructions.md, "The paths"): a flagged row tells Pigeon "read"
 * once; any other row's `read_at` becomes a mirror of the item's. `pigeon_item_id` is written when empty. Best effort:
 * nothing here changes what is shown. Answers how many Pigeon still counted as unread and no longer should.
 */
async function followPigeon(email: string, person: string, pigeon: NonNullable<ReturnType<typeof pigeonInbox>>, pairs: Paired[]): Promise<number> {
  const now = new Date().toISOString();
  const told = await Promise.all(
    pairs.map(async ({ item, row }) => {
      if (!row) return 0;
      if (row.pigeon_read_pending) {
        // The carry-over: the person read it here before it could be paired. Pigeon is told once; the flag stays until it took it.
        const took = item.read ? true : await pigeon.markRead(person, item.id).then(() => true, () => false);
        if (took) await setMirror(email, row.id, { pigeon_item_id: item.id, pigeon_read_pending: false, pigeon_read_changed_at: now }).catch(() => undefined);
        return took && !item.read ? 1 : 0;
      }
      const mirror = item.read ? (item.readAt ?? item.createdAt) : null;
      const differs = (row.read_at ?? null) === null ? mirror !== null : mirror === null;
      if (differs || !row.pigeon_item_id) await setMirror(email, row.id, { read_at: mirror, pigeon_item_id: item.id, pigeon_read_changed_at: now }).catch(() => undefined);
      return 0;
    }),
  );
  return told.reduce<number>((sum, n) => sum + n, 0);
}

const newestFirst = (a: NotificationItem, b: NotificationItem): number => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0);

export async function listFeed(email: string, query: FeedQuery = {}): Promise<FeedPage> {
  const limit = clamp(query.limit);
  const cutover = pigeonCutover()?.toISOString() ?? null;
  const pigeon = cutover ? pigeonInbox() : null;
  const cursor = query.cursor ?? '';
  const filters = { unread: query.unread, kinds: query.kinds };

  // Before the switch-over: the table, as it always was.
  if (!cutover || !pigeon) {
    const before = cursor.startsWith(TABLE_CURSOR) ? isoOrNull(cursor.slice(TABLE_CURSOR.length)) : isoOrNull(query.before);
    const [rows, unread] = await Promise.all([listNotifications(email, { limit, before, ...filters }), countUnread(email)]);
    return { notifications: rows, unread, next: tableCursor(rows, limit), pigeon: false };
  }

  const person = personIdOf(email);
  // The table holds what is older than the switch-over. A row that was sent to Pigeon all the same (under an earlier
  // switch-over time, in a trial) is read from Pigeon, so it is left out here and never shown twice.
  const older = (asked: number, before: string | null) => listNotifications(email, { limit: asked, before: before && before < cutover ? before : cutover, notInPigeon: true, ...filters });
  const olderUnread = countUnread(email, { before: cutover, notInPigeon: true });

  // A page that continues the table's part.
  const tableFrom = cursor.startsWith(TABLE_CURSOR) ? isoOrNull(cursor.slice(TABLE_CURSOR.length)) : !cursor ? isoOrNull(query.before) : null;
  if (tableFrom) {
    const [rows, tableUnread, pigeonUnread] = await Promise.all([older(limit, tableFrom), olderUnread, pigeon.summary(person).then((s) => s.unreadCount, () => 0)]);
    return { notifications: rows, unread: tableUnread + pigeonUnread, next: tableCursor(rows, limit), pigeon: true };
  }

  // The first page also sends the rows that did not reach Pigeon when they were written.
  const justSent = cursor ? [] : await pushUnsentFor(email);
  const wanted = (n: NotificationItem): boolean => (!query.unread || !n.read_at) && (!query.kinds || query.kinds.length === 0 || query.kinds.includes(n.kind));

  let fromPigeon: NotificationItem[] = [];
  let pigeonUnread = 0;
  let pigeonNext: string | null = null;
  try {
    const page = await pigeon.list(person, { limit, cursor: cursor.startsWith(PIGEON_CURSOR) ? cursor.slice(PIGEON_CURSOR.length) : undefined, unreadOnly: query.unread === true, tag: tagForKinds(query.kinds) });
    const pairs = await withRows(email, page.notifications);
    pigeonUnread = Math.max(0, page.unreadCount - (await followPigeon(email, person, pigeon, pairs)));
    fromPigeon = pairs.map(({ item, row }) => shown(item, row)).filter(wanted);
    pigeonNext = page.nextCursor;
  } catch (error) {
    // Pigeon is away: the older notifications are still shown.
    console.error('[communication] inbox not read:', error instanceof Error ? error.name : 'unknown');
  }

  // Pigeon lists a notification a moment after taking it. One that was sent just now is shown from its row meanwhile.
  const listed = new Set(fromPigeon.map((n) => n.row_id).filter(Boolean));
  const notListedYet = justSent.filter((id) => !listed.has(id));
  if (notListedYet.length > 0) {
    const rows = await getOwnNotifications(email, notListedYet).catch(() => []);
    pigeonUnread += rows.filter((row) => !row.read_at).length;
    fromPigeon = [...rows.filter(wanted), ...fromPigeon];
  }
  // By when each happened: notifications that reached Pigeon together are otherwise in the order they were sent.
  fromPigeon.sort(newestFirst);

  if (pigeonNext) return { notifications: fromPigeon, unread: pigeonUnread + (await olderUnread), next: `${PIGEON_CURSOR}${pigeonNext}`, pigeon: true };

  // Pigeon's part is finished: the table's part follows, on this page when there is room.
  const room = limit - fromPigeon.length;
  if (room <= 0) return { notifications: fromPigeon, unread: pigeonUnread + (await olderUnread), next: `${TABLE_CURSOR}${cutover}`, pigeon: true };
  const [rows, tableUnread] = await Promise.all([older(room, null), olderUnread]);
  return { notifications: [...fromPigeon, ...rows], unread: pigeonUnread + tableUnread, next: tableCursor(rows, room), pigeon: true };
}
```

`pigeon.list` takes a `limit` of 1 to 100. The recipient is always the caller's own verified email, resolved by the route from the session.

## Read, unread, mark all

```ts
const PIGEON_ID = /^[A-Za-z0-9_-]{1,64}$/;
const CONCURRENCY = 5;
/** Mark-all gives up after this many of Pigeon's batches, so a long backlog cannot hold a request open. */
const MAX_READ_ALL_ROUNDS = 10;

export interface MarkResult { marked: number; notTaken: number }

/**
 * Marks these read, or unread again, by the rule of read-sync.instructions.md: Pigeon first when the item is known
 * (`pg:<id>`, or a row's `pigeon_item_id`), and the row only after Pigeon took it. Answers how many were not taken, so a
 * mark the person asked for can say so.
 */
export async function markFeed(email: string, ids: string[], read: boolean): Promise<MarkResult> {
  const mark = read ? markRead : markUnread;
  const pigeon = pigeonCutover() ? pigeonInbox() : null;
  const person = personIdOf(email);
  const items = [...new Set(ids.filter((id) => id.startsWith(PIGEON_ID_PREFIX)).map((id) => id.slice(PIGEON_ID_PREFIX.length)))].filter((id) => PIGEON_ID.test(id));
  // A plain row id may still name an item in Pigeon, through pigeon_item_id.
  const rows = await getOwnNotifications(email, ids.filter(isId));
  const known = [...items.map((itemId) => ({ itemId, rowId: null as string | null })), ...rows.filter((r) => r.pigeon_item_id).map((r) => ({ itemId: r.pigeon_item_id!, rowId: r.id }))];
  let marked = 0;
  let notTaken = 0;
  for (let start = 0; start < known.length; start += CONCURRENCY) {
    await Promise.all(
      known.slice(start, start + CONCURRENCY).map(async ({ itemId, rowId }) => {
        if (!pigeon) return void (notTaken += 1);
        try {
          const r = await (read ? pigeon.markRead(person, itemId) : pigeon.markUnread(person, itemId));
          const row = rowId ?? notificationIdOfLink(r.notification.link);
          // Pigeon took it: the mirror follows.
          if (row) await setMirror(email, row, { read_at: r.notification.readAt, pigeon_item_id: itemId, pigeon_read_pending: false, pigeon_read_changed_at: new Date().toISOString() });
          marked += 1;
        } catch (error) {
          if (isNotFound(error) && rowId) {
            // Pigeon no longer holds it: the row is its own home again.
            await setMirror(email, rowId, { pigeon_item_id: null });
            marked += await mark(email, [rowId]);
          } else notTaken += 1; // a timeout or an error: nothing changes
        }
      }),
    );
  }
  // Rows whose item is not known: marked here; a sent row read here carries the flag for the next listing.
  const unknown = rows.filter((r) => !r.pigeon_item_id).map((r) => r.id);
  if (unknown.length > 0) {
    marked += await mark(email, unknown);
    const sent = rows.filter((r) => !r.pigeon_item_id && r.pigeon_relayed_at).map((r) => r.id);
    for (const id of sent) await setMirror(email, id, { pigeon_read_pending: read });
  }
  return { marked, notTaken };
}

/** Pigeon's read-all first, to its end. Only when it completes are the sent rows marked; the never-sent ones always are. */
export async function markFeedAllRead(email: string): Promise<MarkResult & { complete: boolean }> {
  const pigeon = pigeonCutover() ? pigeonInbox() : null;
  if (!pigeon) return { marked: await markAllRead(email), notTaken: 0, complete: true };
  const person = personIdOf(email);
  let complete = false;
  try {
    for (let round = 0; round < MAX_READ_ALL_ROUNDS; round += 1) {
      const result = await pigeon.markAllRead(person); // Pigeon marks one batch per call; `remaining` above 0 means there is more
      if (result.remaining <= 0) {
        complete = true;
        break;
      }
    }
  } catch (error) {
    console.error('[communication] inbox not marked read:', error instanceof Error ? error.name : 'unknown');
  }
  if (complete) return { marked: await markAllRead(email), notTaken: 0, complete };
  // Pigeon did not finish: only the rows it never held are marked, and the answer says the rest were not.
  return { marked: await markAllRead(email, { notInPigeon: true }), notTaken: await countUnread(email, { inPigeon: true }), complete };
}
```

`isNotFound(error)` is true for the client's `not_found` answer (a `CommunicationError` whose `code` is `not_found`). `pigeon_relayed_at` is the sent mark the outbox writes. `markAllRead` and `countUnread` take the same `notInPigeon` filter as `listNotifications`, and `countUnread` its opposite, `inPigeon`.

Ownership is never taken on trust. Pigeon answers `not_found` for an item that is not that person's or that this app's key does not show, and the table functions filter by the caller's email. An id that is neither a row id nor a well-formed `pg:` id is ignored.

`markAllRead` in Pigeon marks only what this app's key shows (its own notifications and the organisation's announcements): an app never clears another app's notifications.

## The unread count

`unread = Pigeon's unreadCount for this key + the table's unread rows older than the switch-over and not sent`.

Pigeon's count includes the announcements, and it is the whole count whatever `tag` or `unreadOnly` the page asked for. Subtract what `followPigeon` just told Pigeon on this page (the carry-over), so the badge does not lag a request behind.

## Filters

- **Unread only:** passed to Pigeon as `unreadOnly`, and checked again on the result, because a flagged row (read here, not yet told to Pigeon) must not show.
- **By kind:** Pigeon filters by tag, not by the app's kinds. When all the requested kinds map to one tag, pass it to narrow the page; then filter by kind on what comes back. A filtered page can therefore hold fewer items than `limit` while more pages exist. Clients must follow `next` until it is null instead of treating a short page as the end.

## What makes the bell look different, and the fix for each

Parity with the old bell is the acceptance test. Open the old and the new side by side as the same person. Each of these was seen for real:

| Seen | Why | Fix (all in the code above) |
|---|---|---|
| Old notifications show "just now" | Pigeon's `createdAt` is the send time, and rows from before go-live were sent late | Show the row's `created_at`. Set the switch-over to go-live day, not earlier. |
| Read notifications are unread again | The row was read in the app before it could be paired with its item | Flag it (`pigeon_read_pending`) and let the next listing tell Pigeon once; set the flag on every read sent row at go-live. |
| A new notification takes seconds to appear | Pigeon lists it after its worker delivered it | Show just-sent rows from the table until Pigeon lists them. |
| A notification appears twice | It is in Pigeon and also in the table part | `notInPigeon` on the table part. |
| Order within a burst is wrong | Rows sent together arrive in send order | Sort the Pigeon part by the time shown. |
| A link `?n=<id>` opens nothing | The page looked the id up among the items on screen, which now have `pg:` ids | Addresses use `urlIdOf` (the row id); the page looks up a missing one with `GET ?id=<row id>`. |
| The text differs from the old bell | The row was updated after sending | Show the row's text, not Pigeon's. |

## The interface

Small, and the only visible additions:

- **Paging** follows `next` instead of "created before the last item".
- **Addresses** (`?n=`) use `urlIdOf(item)`. When the named notification is not among the loaded items, fetch it once with `GET /api/notifications?id=<id>` (answers the caller's own row, or null) and pin it.
- **An item without a row** (`subject_id` null, kinds `announcement` and `general`) renders as plain text: title, text, and an "Open" link **only when `link` starts with `https://`**, opened in a new tab with `rel="noopener noreferrer"`. Never render its text as markup.
- **A gear** in the bell and on the page, to the settings page.
- Labels and colours for the two new kinds.

## Known limits

- **Order across pages** is by Pigeon's own order (send time); the sort by the row's time is within a page. With immediate sending the two are the same to within a second. They differ only for rows sent late (the safety net), and only across a page boundary.
- **An opted-out person's new rows do not reach the bell,** here or in any other app that reads Pigeon. They are still written and still marked as sent. That is the choice working, not a bug; anything else built on the table (a digest email) is unaffected. One exception, with the safety net only: a row that is sent *by the person opening the first page* is shown from the table on that one page, because Pigeon accepts it first and refuses it a moment later. It is gone on the next load. With immediate sending this hardly occurs.
- **While Pigeon cannot be reached, new notifications do not appear in the app's own bell.** The table part only holds what is older than the switch-over, so a row written after it shows once it has been sent. The older ones are still shown, the rows are still written, and each unsent row is tried again every time its person opens the first page. If the app must show new notifications even with Pigeon down, add the person's unsent rows from after the switch-over to the first page; the worked example does not. Rows after the switch-over that stay unsent are worth a periodic count (`rollout.instructions.md`).
- **A mark needs Pigeon.** For a notification Pigeon holds, a mark made while Pigeon cannot be reached is not taken, and the person is told. That is the price of one home for read state: there is never a moment when the app says read and Pigeon says unread.
