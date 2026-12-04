# Worked example: a feedback app with hook-written notifications

The first app migrated is a feedback app (Next.js on AWS Amplify, a Buildpad data service behind it). It had its own notification bell and page for a long time before Pigeon existed. This is how it mapped onto the skill, what the numbers were, and what went wrong on the way. Read it for the shape and the lessons; the names are that app's own: use your app's. There is nothing to look up or connect to in that app.

## Contents

- Where it started
- The decisions, and the ones that were reversed
- What was built
- Changes outside the app's code
- Numbers
- What went wrong, and what it taught
- What was needed from Pigeon itself
- What is still open

## Where it started

- A table `feedback_notifications`: one row per person and event, with `kind`, `title`, `snippet`, `submission_id` (the feedback it is about), `comment_id`, `read_at`, `created_at`.
- A bell and a two-pane notifications page reading that table, with links such as `/dashboard/notifications?n=<row id>`.
- **Nine scripts in the data service** (runtime hooks) wrote almost all rows: new feedback, assignment, two kinds of mention, a comment on a thread, a status change, resolved, closed by the submitter, and an update from an automation. Two places in the app's own code wrote the rest.
- Things built on the table: a daily digest email of unread notifications, and a rule that holding a notification about a feedback item lets the person open it.
- Several scripts **fold** new activity into an unread row instead of adding one ("3 new comments on: ...").
- Local development used the **same data service as production**.

## The decisions, and the ones that were reversed

| Question | First answer | Final answer | Why it changed |
|---|---|---|---|
| How do rows reach Pigeon? | A scheduled job relays them | Each writer sends at once | The owner did not want a cron between an event and its notification. |
| Do the nine scripts need changing? | No: a person's unsent rows are sent when they open the app | Yes, all nine send at once; send-on-open stays as the safety net | People go straight to Cockpit without opening the app, and Pigeon's message list showed "one message" for an event that notified seven people, which confused everyone reading it. |
| The switch-over time | Four days before go-live, to have data to look at locally | Go-live day, 00:00 UTC | Older rows showed as "just now" and read ones came back unread. |
| Tags | A tag per kind | Only `mention` and `comment`; the rest untagged | Tags are optional, and only those two match a tab in Cockpit. |
| Consent screen | In-app and email switches | In-app only | Email does not go through Pigeon yet. |
| "Show where each notification comes from" | A small label | Nothing | An implementation detail. |

The lesson in the second row: "sent when the person opens the app" is a fine safety net and a poor primary path. It makes the other app's view depend on behaviour in this one.

## What was built

In the app (`lib/communication/`):

| File | What |
|---|---|
| `client.ts` | The client and the inbox client, `null` when not configured |
| `person.ts`, `session.ts` | `personIdOf`, `resolvePerson` from the app's own session |
| `cutover.ts` | `PIGEON_CUTOVER` |
| `links.ts` | The link with `nid=<row id>`, and reading the id back |
| `tags.ts` | Kind to tag |
| `notify.ts` | `sendNotification` |
| `outbox.ts` | The four push functions and `markReadFromPigeon` |
| `feed.ts` | `listFeed`, `markFeed`, `markFeedAllRead` |

Routes: the existing list and mark-read routes now call `feed.ts`; new ones for the push (`/api/internal/notifications/push`), Pigeon's events (`/api/communication/events`) and preferences (`/api/communication/preferences`). One new page, the settings. In the interface: a gear in the bell and on the page, a plain rendering for items without a row, paging by cursor, and `?n=` addresses built from the row id.

In the data service: the block in each of the nine scripts, a setup tool (`status | apply | on | off`), and tests that run the scripts' real source.

## Changes outside the app's code

All additive, each made after the owner's go-ahead:

| Change | Where |
|---|---|
| One nullable timestamp column, `pigeon_relayed_at` | The notifications table |
| One collection with one row (`url`, `secret`), no permission for any role, not scoped | The data service |
| The block in nine scripts | The data service's runtime hooks |
| The app's public host added to `EXTENSION_ALLOWED_DOMAINS` | The data service's own deployment, by hand on its host, because the platform had no setting for it |
| Five environment variables | The app's deployment |
| A sub-tenant, a key, the template, an event endpoint | Pigeon |

## Numbers

- Time from an event to "sent" on the row, measured live twice: **1.4 seconds**. To "listed by Pigeon": under 4 seconds.
- The row is written by the script about 0.9 seconds after the event; the push adds about half a second.
- The push step's own limit is 4 seconds; the scripts' limits are 8 to 15 seconds.
- The app's client gives a send two attempts, 4 seconds each, 7 in all.
- At the moment immediate sending was switched on, 45 notifications written since the switch-over were waiting for 9 people who had not opened the app. The owner chose not to sweep them.
- Tests were added for every piece, including ones that execute each script's real source.

## What went wrong, and what it taught

| What happened | Lesson |
|---|---|
| A trial with a switch-over four days back made the local bell show old notifications as "just now" and read ones as unread, next to production. | Show the row's time; take read state from Pigeon (the row is a mirror, with the carry-over flag for reads made before pairing); set the switch-over to go-live day. Compare side by side before proposing anything. |
| A new notification took a few seconds to appear in the app's own bell. | Show rows that were just sent from the table until Pigeon lists them. |
| Rows sent in the trial would later have been shown twice. | The table part leaves out rows already sent. |
| The first plan to delete trial messages from Pigeon read the row id from the wrong field, so nothing matched and all eighteen messages, one of them real, were classed as trial data. | List read-only, classify strictly, keep what cannot be placed, read the list before deleting. |
| The owner asked why Pigeon showed one message for an event that notified a whole team. | Send-on-open hides everyone who has not opened the app. It was the push for sending at once. |
| The scripts' call to the app was refused: the sandbox may only call hosts on an allow-list. | Probe the sandbox before promising a date. A temporary cron job that makes the call and returns the error is a safe probe. |
| The platform had no setting for that allow-list. The owner edited the data service's environment on its host and restarted one container. | Some prerequisites are outside the repository and outside the agent's reach. Give exact steps, never ask for the environment file, never restart a host. Tell the owner the change may be lost if the platform rebuilds the container. |
| The agent said the event endpoint is registered "in the console". It is not: it is one call to the admin API from a signed-in browser. | Check an operator step against Pigeon's documentation, or with its operator, before guiding someone through it. |
| The local package manager was slightly older than the repository's and rewrote the lockfile. | Install with the version the repository pins. |
| The package's bundled browser for end-to-end tests was not installed. | Fall back to the system browser with a temporary config, and restore any file a dev server rewrote. |
| Test accounts in the browser were ones the scripts never notify. | Insert rows for the test account by hand for the two-app test, and delete them after. |
| A flaky unit test assumed the order of two concurrent sends. | Assert on the set, not the order. |
| The first version of `sendNotification` cut the text to 1800 characters although its own template takes 500, and fell back to the generic template on any refusal. It never bit, because the scripts already cut what they write to 200 or 500 characters, but one over-long text would have sent that server's notifications without a link for ten minutes. A review of this skill against Pigeon's source found it. | Cut to the template's own limit. Fall back only for a missing template, recognised by the detail code. Read the limits from Pigeon, do not assume them. |

## What was needed from Pigeon itself

Three additions, all generic and all released in the package's 0.7.0:

- **`markUnread` for an app's own key.** The bell had "mark as unread"; Pigeon only had it for the cross-app inbox.
- **A `tag` filter on an app's list,** so "only mentions" can be asked of Pigeon.
- **The tag kept on each listed notification** by the package.

Before asking for a change in Pigeon, check it is something any app would want. These three were. A field for "the app's own row id" was not asked for: the link and `reference` already carry it.

## What is still open

- **A read event arriving in production has not been observed yet.** The route is covered by tests and the endpoint is registered; reads made in the other app were seen to reach the app through the listing.
- **Four of the nine scripts** (new feedback, resolved, closed by the submitter, the automation's update) had not fired for real between their deploy and the time of writing. They are covered by tests that run their source, and the same block was exercised live in two other scripts.
- **The read-state rule** of `read-sync.instructions.md` (Pigeon decides, the row is a mirror) replaced the first version's "read in either place is read", under which an "unread" made in the other app turned read again.
- **The allow-list entry** on the data service's host was made by hand.
- **Email** still goes out from the app itself. Moving it to Pigeon is the next phase, with tenant-wide consent rules that the in-app switch does not cover.
