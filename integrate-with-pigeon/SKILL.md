---
name: integrate-with-pigeon
description: The starting point for connecting any Xtremax app (an xApp) to Pigeon, the Communication Gateway, and to Cockpit, the place where people see the notifications of all their apps. Works out which of the three proven integration levels the app needs - a bell only, the app's own notifications kept and sent to Pigeon, and threads that people can read and answer from Cockpit - then runs the matching skills of @xtremax/pigeon in the right order with the operator steps in between. Use this whenever someone asks to "integrate with Pigeon", "connect our app to Cockpit", "make our notifications show in Cockpit", "let people reply from Cockpit", "onboard a new app to Pigeon", or asks for a plan or estimate for such a move, even if they name no skill. Prefer it over the more specific skills when the starting point is unclear.
user-invokable: true
---

# Integrate an app with Pigeon and Cockpit

> This copy was taken from `@xtremax/pigeon` 0.12.2. Pigeon's repository is the source: `npx @xtremax/pigeon add-skill` in a project installs the package's own copy over this one, which is how a project gets a newer skill.

Several apps are integrated end to end and in production. This skill puts what they learned into one path for the next app; everything it needs is written here and in the sibling skills, so there is no other app to look at or connect to. It does no work itself: it decides which of the package's skills apply, in which order, and what the people around the code (a Pigeon operator, a Pigeon admin, a tenant admin, the app's owner) must do between the steps.

`npx @xtremax/pigeon add-skill` copies every skill named here into `.claude/skills/` (and `.kiro/skills/`). They are siblings of this one.

## The rule everything rests on

**The app owns its data and is its only writer. Pigeon owns the notification and its read state. Cockpit keeps nothing.**

- A notification is sent to Pigeon by the app, at once, and Pigeon delivers it to every place that shows it (the app's own bell, Cockpit).
- Read and unread live in Pigeon. If the app keeps its own column, it is a mirror of Pigeon, written from what Pigeon answers or reports.
- A thread (a feedback item, a page comment, a task) lives in the app. Cockpit shows it by asking the app, through Pigeon, every time; any reply, reaction, edit, delete or marking done is applied by the app's own code and rules, as if the person had made it in the app.

Nothing is copied that could drift. When a design seems to need a copy (a second notifications table, a cache of the thread in Cockpit, a read flag the app pushes to Pigeon because "its row says read"), it is the wrong design.

## Which level the app needs

| The app today | Level | Skill | Like |
|---|---|---|---|
| Has no in-app notifications | 1. Pigeon's bell | `add-pigeon-notifications` | Account and organisation events, nothing to answer |
| Has its own notifications table, bell or page that people use | 2. Keep its own, send each to Pigeon | `migrate-notifications-to-pigeon` | A bell and a notifications page people already use |
| Its notifications are about a thread people answer (comments, replies, mentions) | 3. Threads in Cockpit | `add-cockpit-threads`, after level 1 or 2 | Feedback items, page comments, tasks people mark done |

Levels build on each other: level 3 needs the notifications of level 1 or 2 first, because a thread is reached from a notification, and only notifications sent with a thread `detail` (level 3, step 7) can show their thread live. On a level 1 app, level 3 adds the events route and puts the detail into the app's `notify()` helper. Ask the user which level they want when it is not obvious; most apps with comments want level 3 in the end, and it is fine to ship level 1 or 2 first and add 3 later.

What each level gives people:

1. A bell in the app with Pigeon's panel, a full list and an on/off switch. The same notifications show in Cockpit's Inbox.
2. The app's bell and page look exactly as before, with their history and links; every new notification also shows in Cockpit, and read/unread is the same in both.
3. In Cockpit, opening a notification shows the thread as the app holds it now, and the person can reply (with Markdown, mentions and files), react, edit and delete their own comments, and mark a thread the app flags as done, without opening the app. A person without access sees "no longer available".

## The order, end to end

Each step names who does it. "You" is the coding agent; the others are people. Do not do their steps for them; list them for the user.

| # | Step | Who | Where it is written |
|---|---|---|---|
| 1 | Get the app's key and Pigeon's address: `COMMUNICATION_URL`, `COMMUNICATION_API_KEY` (from `get_project_detail`'s `communication` connector, whose card on the Connectors page reads "Pigeon", or a Pigeon operator) | user / operator | `add-pigeon-notifications`, Step 2 |
| 2 | Install `@xtremax/pigeon` (0.8.1 or later) and, for level 3, `zod` 4 | you | `add-pigeon-notifications`, Step 1 |
| 3 | One person id everywhere: the lower-cased email | you | `add-pigeon-notifications`, Step 4 |
| 4 | Level 1: the inbox route and the bell. Level 2: the outbox, every writer sends at once, the one combined list | you | the level's skill |
| 5 | Levels 2 and 3: the events route `POST /api/communication/events` with `createEventHandler`, and its secret `COMMUNICATION_EVENTS_SECRET`. Level 1 alone needs none | you; the secret is shown once to whoever registers the endpoint | level 2: `migrate-notifications-to-pigeon`, `references/read-sync.instructions.md`; level 3 on a level 1 app: `add-cockpit-threads`, Step 5 |
| 6 | Level 2: read state, the mirror columns, the carry-over run | you, then the app's owner runs it at go-live | same |
| 7 | Level 3: send a thread `detail` with each notification, answer `readThread` and `applyThreadAction` (with `complete` on the threads the app flags as completable, behind its own switch) | you | `add-cockpit-threads` |
| 8 | Add the new fields in the data service **before** the code that uses them is deployed | app owner (or you, when you have the rights; check before you apply on a shared data service) | `references/data-model.instructions.md` and `data-model/level-<n>.spec.json` |
| 9 | Deploy | user (merge to `main`; Amplify builds) | `migrate-notifications-to-pigeon`, `references/rollout.instructions.md` |
| 10 | Levels 2 and 3: register the events endpoint for the app's API client (on the API client's page in the console, under **Events address**), then tick, under "Events it asks for" on the API client's page: **Read and unread** for level 2, **Thread reads** and **Thread actions** for level 3 | Pigeon operator | `add-cockpit-threads`, `references/go-live.instructions.md` |
| 11 | Level 3: grant **Act across apps** (`inbox:act-across`) to the tenant's Cockpit key, then test the key again in Cockpit's settings | Pigeon admin, then a tenant admin | same |
| 12 | The live checks, on a test tenant first | you with the user signed in | the level's skill |

Steps 10 and 11 can be done any time after step 9 and undone at any time: unticking the types is the off switch, and nothing needs repairing afterwards.

## The data to add

One standard, from what the level 2 and 3 apps all ended with: `references/data-model.instructions.md`, with the fields of each level in machine-readable form in `data-model/level-1.spec.json`, `level-2.spec.json` and `level-3.spec.json`.

| Level | Fields |
|---|---|
| 1 | None |
| 2 | On each collection whose rows become notifications: `pigeon_relayed_at`, `pigeon_item_id`, `pigeon_read_pending`, `pigeon_read_changed_at` |
| 3 | On each comments collection: `cockpit_action_id` (unique) |

Every field may be empty, is hidden and read-only in the admin screens, is written only by the app, and is added before the code that reads it. Do not invent other fields: if the app seems to need one, the design is probably keeping a copy of something Pigeon or the app already holds.

## Decisions to settle with the user first

Give a recommendation with each; these are the ones the three apps ended with.

| Decision | Recommended |
|---|---|
| Keep the app's own bell (level 2) or use the package's (level 1) | Keep it if people already use one |
| When a notification goes to Pigeon | At once, by whoever writes it; a catch-up when the person opens the app as the safety net |
| Tags (Cockpit's tabs) | Only `mention`, `comment`, `task`, `approval` where they fit; otherwise none |
| How actions from Cockpit are applied (level 3) | Decided by the same server code the app's own screens use, called with the person's id. Only where the app's screens write with the person's own token does the adapter resolve the data service's rules itself (see `add-cockpit-threads`). Either way the app needs a server-side credential that can write without a session |
| Whether Reply in Cockpit files the answer under a comment (level 3) | Only when the app's comments take replies: save `parent` and offer `reply`. With flat comments leave `reply` out and refuse a `parent` as `invalid_input`; Cockpit then posts a comment that mentions the author (`add-cockpit-threads`) |
| Which files a reply from Cockpit takes | What the app's own reply box takes, checked on the bytes; pictures only is fine |
| Whether pictures in a thread show as thumbnails in Cockpit | Yes, through signed links that expire (`add-cockpit-threads`, `references/pictures-and-files.instructions.md`) |

## What not to build

- No second notifications table, no polling, no local consent flag: Pigeon has them.
- No copy of a thread in Cockpit or Pigeon, and no "sync" job: Cockpit asks the app live.
- No call from the app to Cockpit, and none from Cockpit to the app: everything goes through Pigeon, signed.
- No access rule outside the app: Pigeon checks only that the notification is the person's; the app decides everything else, as its own screens decide it.
- No key in the browser: `COMMUNICATION_API_KEY` reads anybody's notifications.

## The shapes an integration takes

Use this as a map. The details, with the lessons, are in `add-cockpit-threads`, `references/worked-examples.instructions.md`, and `migrate-notifications-to-pigeon`, `references/worked-example.instructions.md`. Pick the column closest to the app in front of you; the skills hold everything needed, so there is no other app to read or connect to.

| Piece | Bell only (level 1) | Notifications written by data-service hooks (levels 2 and 3) | Notifications written by the app's server (levels 2 and 3) |
|---|---|---|---|
| Bell | Pigeon's `NotificationBell` | its own | its own |
| Send | a `notify()` helper in the app | an outbox; each hook asks the app to send what it wrote | an outbox; the code that writes the row sends it |
| Events route | none | `app/api/communication/events/route.ts` | same path |
| Read state | Pigeon only | mirror on the notifications table | mirror on each notification table |
| Thread `ref` | none | `feedback:<item id>` | `comment:<first comment id>`, `page:<page id>` |
| Acting from Cockpit | none | service account, the person's own policies resolved, then the author set | as the person, through the same server functions as the app's screens (`{ userId }`) |
| Files from Cockpit | none | the app's attachment types, checked on the bytes | pictures only |
| Pictures in the thread | none | signed links with an expiry | signed links valid 7 days |

## When the user only wants a plan

Write the plan as the table above for their app: which level, the steps with who does each, the fields to add, the environment variables, what people will notice (for example: the organisation's announcements appear in the app's bell at level 1), and how to switch it off. Do not write code before they agree.
