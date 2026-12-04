# Worked examples: the three shapes

Three shapes, each running in production. Use the one closest to the app in front of you as the model, and read "What went wrong" before going live. Everything needed is written here: there is no other app to read, and none to connect to.

## A bell, nothing stored

- **Level 1** (`add-pigeon-notifications`). No notifications of its own before Pigeon.
- `app/api/communication/inbox/[...path]/route.ts` with `createInboxHandler`; `components/communication/NotificationBellMount.tsx` with `InboxProvider` and `NotificationBell`; `lib/communication/notify.ts` sends; `app/api/communication/preferences/route.ts` and a settings page for the on/off switch.
- No events route, no read mirror, no thread detail: its notifications (account and organisation events) are not about a thread. It needs nothing of this skill.

## Feedback items: notifications written by data-service hooks, staff acting through policies

- **Level 2, then 3.** Its own notifications table, written mostly by the data service's hooks; an outbox sends each row to Pigeon at once (each hook ends by asking the app to send what it wrote); one list from Pigeon and the table; read state mirrored (`pigeon_item_id`, `pigeon_read_pending`, `pigeon_read_changed_at`).
- **Thread:** a feedback item. `ref` is `feedback:<item id>`. The detail has the item's description, status, screenshots and attachments, and its comments, replies, closing and rating notes; status changes are events.
- **Text:** the app stores the same Markdown the contract uses, so text passes almost unchanged.
- **Who acts:** two audiences.
  - People who submitted, were mentioned, assigned or shared reach an item through the app's own "my items" lookup, run with the service account.
  - Staff work on a dashboard with their own token, so the data service's policies decide. The adapter resolves the staff member's roles in the item's tenant, their policies and permission rows, with dynamic filters filled in (`adapter.instructions.md`, "Acting with a service account"). It writes with the service account and sets the author field to the staff member right after.
- **Comments:** the create, edit and delete code was lifted out of the app's routes into functions both the routes and the adapter call.
- **Replies:** a comment can answer another (its parent is stored), so the live thread offers `reply` beside `comment` to whoever may comment, and a `comment` action's `parent` is saved as that parent.
- **Files:** the app's comment attachment types (images, PDF, Office, text, CSV; no audio), checked on the bytes with the upload's own check.
- **Pictures:** screenshots and image attachments by signed links.
- **Reactions:** a fixed set, set on or off.
- **Mentions:** everyone the app's picker offers, participants first, without the viewer.
- **Notifications:** database hooks; the mention hook skips the author only when the comment has `cockpit_action_id`.
- **Fields:** a small `status | apply` script adds `cockpit_action_id` and verifies it is unique.

## Page comments: notifications written by the app's server, acting as the person

- **Level 2, then 3.** Notifications are rows of three tables (mentions, page shares, folder shares), each with the read mirror.
- **Threads:** two kinds.
  - `comment:<first comment id>`: a comment thread on a page, fully actionable.
  - `page:<page id>`: a page shared with the person. Readable, offers nothing; any action is `not_supported`.
- **Text:** the app has its own markup. A `toMarkup` / `fromMarkup` pair translates both ways, mentions included. Pictures inside a comment body show as `[picture]` and are put back on an edit (`keepPictures`).
- **Who acts:** the person. Every action calls the same server functions as the app's own screens, with `{ userId }` (add, update and delete a comment; add and remove a reaction). Access is the app's own "load this page for this user" and the comment list's `canComment` and `canModerate`. A new comment is written by the service credential and its author set right after, inside the same function. A repeat that finds the comment without its author yet throws, so the next Send again settles it.
- **Replies:** every comment of a thread hangs under its first comment. `parent: null` answers the first comment and any other `parent` answers that comment, so the live thread offers `reply` with `comment`.
- **The action's id** travels to the comment write and to the mention notifier through `AsyncLocalStorage` (`asRelayedAction` / `relayedAction()`), so the functions' signatures did not change.
- **Files:** pictures only (PNG, JPEG, GIF, WebP), checked by sniffing, stored as comment pictures; `attach` is left out when the file store is not configured.
- **Pictures:** signed links valid 7 days under a secret of their own (`pictures-and-files.instructions.md`).
- **Mentions:** the app's people search within the person's guest scope, up to 1,000, participants then the page's people then everyone, the person included.
- **Delete:** never the thread's first comment from Cockpit (`not_supported`); a comment already gone is accepted.

## What went wrong on the way

| What happened | Why | What to do |
|---|---|---|
| The first open after a deploy showed the copy, read-only | A cold start took the read past Pigeon's limit | Pigeon's limit was raised to 8 seconds and Cockpit waits for the final answer before drawing. Keep reads fast; open twice before calling it broken |
| Self-mentions made in the app stopped notifying people | The mention hook was changed to skip the author on every comment, not only on relayed ones | Skip the author only for an action from Cockpit (`cockpit_action_id` set, or the relayed-action context) |
| People the app's picker offers were missing in Cockpit | `mentionable` was capped at 50, so most of the people the app's picker offers were cut | Send everyone the app's picker offers, up to 1,000 (SDK 0.8.1) |
| Cockpit's editor wrote text the apps stored differently | Each side had its own markup | Text is now one comment Markdown everywhere (`thread-detail.instructions.md`); translate at the app's edge |
| A new collection was not created by a schema script | The data service answered an empty field list for a missing collection, not 404 | Treat "no fields" as missing; verify after every apply |
| A hook deploy script would have replaced eight hooks | It deploys every hook in the folder | Diff each hook against the live one first; deploy only when the differences are yours |
| A worktree build failed | `.env.local` is not in a fresh worktree | Link or copy it before building |
| A service token from a laptop was refused by one app's data service | Tokens are per environment | Leave field changes to the app's owner in the Studio, and list them in the plan |
| A reply sent from Cockpit showed in the app as a plain comment | Cockpit offered Reply on every comment; the app's comments were flat and it ignored `parent` | An app with flat comments leaves `reply` out of `actions` and refuses a `parent` as `invalid_input`; Cockpit then posts a comment that mentions the author. An app whose comments take replies saves `parent` and offers `reply` (SDK 0.12.0) |
| Pigeon's admin API refused a bearer token | Its admin side takes a console session only | Operator steps are done in the console by a signed-in person |
