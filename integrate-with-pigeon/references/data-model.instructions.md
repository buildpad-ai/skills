# The data an app adds to integrate with Pigeon

The apps integrated so far each worked out on their own what to add to their data for Pigeon and Cockpit, and arrived at
the same fields. This page is that result, as the standard for every app that follows: what to add at each level, why, and the
rules each field obeys.

The fields are listed field by field in machine-readable form beside this guide, one file per level:

| Level | File | What it adds |
| --- | --- | --- |
| 1. Pigeon's bell only | `data-model/level-1.spec.json` | Nothing |
| 2. The app keeps its own notifications | `data-model/level-2.spec.json` | Four fields on each collection whose rows become Pigeon notifications |
| 3. Threads answered from Cockpit | `data-model/level-3.spec.json` | One field on each collection whose rows are comments |

The files use the shape of the apps' own data specifications:

- `addFields` holds a list of `{ collection, fields }`;
- each field is written as the data service's field API takes it (`field`, `type`, `meta`, `schema`);
- the collection is a placeholder (`<notifications>`, `<comments>`): repeat the entry for each of your collections.

Which level an app needs is decided in `SKILL.md` ("Which level the app needs"). Levels build on each other, so a level 3
app adds the fields of level 2 too, if it keeps its own notification rows.

## Level 1: Pigeon's bell only

**Nothing.** Pigeon keeps the notifications, their read state and the person's choice, and the package's bell shows them.
The app sends each notification and stores nothing about it. Do not add a "sent" or "read" column "just in case": nothing
would read it, and it would drift.

## Level 2: the app keeps its own notification rows

Add these four on **every collection whose rows become Pigeon notifications**: one notifications table, or several when
each kind of notification is a row of its own (a mention, a page share, a folder share).

| Field | Type | Empty | Default | What it holds | Who writes it |
| --- | --- | --- | --- | --- | --- |
| `pigeon_relayed_at` | timestamp | yes | none | When the row was sent to Pigeon. Empty: not sent (every row from before go-live, and a newer one that has not got through yet and is tried again). From this moment on, Pigeon is the home of the row's read state. | The app, after Pigeon accepted the send |
| `pigeon_item_id` | string, at most 64 | yes | none | The Pigeon inbox item paired with the row, written whenever a listing pairs them or an event names it. With it, a mark goes to Pigeon by id. Emptied when Pigeon answers `not_found` (the item is gone). | The app |
| `pigeon_read_pending` | boolean | yes | `false` | The carry-over flag: the person read a sent row in the app while the app could not name its item in Pigeon. The next listing that pairs the row tells Pigeon "read" once and clears it. Only something the person did in the app sets it; nothing from Pigeon does. | The app |
| `pigeon_read_changed_at` | timestamp | yes | none | When the row's read column was last set from Pigeon: a report's own time, or the time of a listing or a mark. A report older than it is ignored. | The app |

**The app's own read column stays.** It is `read_at`, `is_read` or whatever the app already has. Once a row is sent, that
column is a **mirror** of Pigeon's read state: written from what Pigeon answers or reports, and never sent back to Pigeon
because "the row says read". A row that was never sent is its own home, as before Pigeon. The paths that write the mirror
are in `migrate-notifications-to-pigeon`, `references/read-sync.instructions.md`.

**The one-time carry-over, at go-live.** Before the read-state code is deployed, one run sets `pigeon_read_pending` on
every row that is sent and already read (`pigeon_relayed_at` set and the read column set). That applies the old rule
("read in either place is read") one last time, so no read made in the app before go-live is lost: the next listing tells
Pigeon. Write it as a small script: a dry run by default that counts the rows, `--apply` to write them one by one, and a
second run that finds nothing.

## Level 3: threads answered from Cockpit

Add this on **every collection whose rows are comments** that a person can write from Cockpit.

| Field | Type | Empty | Default | What it holds | Who writes it |
| --- | --- | --- | --- | --- | --- |
| `cockpit_action_id` | string, at most 36, **unique** | yes | none | The id of the Cockpit action that wrote the comment. When Cockpit sends the same reply again ("Send again"), the app finds this comment and makes no second one, and the unique index settles two copies arriving at once. Empty on every comment made in the app itself. | The app, when it applies a `comment` action |

How the app uses it is in `add-cockpit-threads` (Step 4, "the repeat rule").

## Rules for every field above

1. **Names start with `pigeon_` or `cockpit_`.** Anyone reading the data sees at once that the field belongs to the
   integration and not to the app's own model.
2. **Every field may be empty**, and the one with a default defaults to `false`. Adding a field therefore changes nothing
   for existing rows or for code that does not read it yet.
3. **Every field is hidden and read-only in the data service's admin screens** (`meta.hidden` and `meta.readonly`). Only
   the app writes them, with its server-side credential. A value edited by hand would break pairing or ordering in ways
   nobody would notice.
4. **Add the fields before the code that reads them is deployed, and never remove them while that code runs.** The app's
   queries name them, so a missing field fails the query. Rolling back the code leaves the fields unused, which is
   harmless.
5. **A newer-wins write is the data service's conditional write of one row**, never a batch update by filter.
   - On the Buildpad Engine it is `PATCH /items/<collection>/<id>?condition=<filter>`, which answers:
     - 200: written;
     - 409: the condition failed (a newer change is already there);
     - 404: the row is gone.
   - The Engine refuses a batch update by `?filter=` to any account that is not an administrator, which includes an
     app's service account.
6. **No notification text, thread or file is stored in them.** The app's own records are the source of what a
   notification says and what a thread holds. Pigeon and Cockpit ask the app for it.

## Applying them

- **Who**:
  - the app's owner, in the data service's admin screens;
  - or the coding agent, with the data service's field tools (for example the `fields` tool of the project's data MCP),
    when it has the rights.
  - Check before applying to a data service another environment shares: local development often uses production's.
- **How**:
  - take the level's file;
  - replace the placeholder collection with each of your collections;
  - create each field as written;
  - then read the fields back and compare them with the file: type, empty, default, unique, hidden and read-only.
- **When**: step 8 of the order in `SKILL.md`, before the deploy that reads the fields, and for level 2 before the
  carry-over run.
- **Document them** in the app's own data documentation, with this page as the reason. A later reader should not have to
  guess why the fields are hidden.

## Not covered yet

**An app that serves several customers, each of which buys the notification hub separately** (its own Pigeon tenant and
Cockpit) needs more than these fields:

- one key per customer;
- which of its units uses which hub;
- the hub that sent each row.

That model is designed but not built in any app yet, so it is not part of this standard. Ask the Pigeon team before
building it. The apps integrated so far each run with one key for the whole deployment.

## Examples

| | A bell only | One notifications table | One table per kind of notification |
| --- | --- | --- | --- |
| Level | 1 | 2 and 3 | 2 and 3 |
| Level 2 fields on | none | the notifications table | each of them (for example mentions, page shares, folder shares) |
| App's read column (the mirror) | none | `read_at` | `read_at` |
| Level 3 field on | none | the comments table | the comments table |
