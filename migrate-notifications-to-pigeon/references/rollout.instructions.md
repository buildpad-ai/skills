# Rollout: testing against a shared backend, going live, verifying, cleaning up, rolling back

The code is the smaller half of this work. Most of what can hurt real people happens here: a local run that sends real notifications, a switch-over time that re-sends last week, a test message left in someone's bell, a script replaced without a backup.

## Contents

- Who does what
- Local testing when the backend is shared with production
- Choosing the switch-over time
- Go-live, in order
- Verifying
- What is still waiting
- Cleaning up test data
- Rollback
- What to tell the user at the end

## Who does what

| Task | Who | Why |
|---|---|---|
| Code, tests, the backend column, the scripts' collection, deploying scripts | The agent, **after the user's go-ahead for each backend change** | They are production changes |
| Creating the sub-tenant, the key, the template | The user (an operator), in Pigeon's console | Needs a signed-in person |
| Adding keys and secrets to the deployment | The user | An agent must never see or type a secret |
| Registering the event endpoint | The user | The signing secret is shown once |
| Changing the backend host's allow-list | The user, or the platform's owner | It is outside the app's repository |
| Deleting anything in Pigeon's own data | Only with the user's explicit grant, for named test data | See "Cleaning up test data" |
| Publishing a new package version, deploying Pigeon | The user | |

When you need the user to do something, give exact steps and say what success looks like. Never ask them to paste a secret or an environment file into the conversation. To confirm a secret is in place, check by effect: list the deployment's variable **names**, or call the route and read the status code.

## Local testing when the backend is shared with production

Ask early: does a local run use the same data service and the same Pigeon as production? Often it does. Then:

- **A local run with the switch-over set sends real notifications to real people.** Opening the app as yourself sends your own unsent rows; a push by record sends everyone's.
- **Every schema change, script change and row you write is in production.**
- **A local deployment builds `http://localhost` links,** which Pigeon drops. Fall back to the public origin (`sending.instructions.md`).
- **A local deployment cannot receive Pigeon's events** (the endpoint must be public https). The event route is covered by tests; the listing, which writes the mirror, is what you can see working locally.

Safe ways to test:

1. Unit tests for everything first.
2. Locally, set the switch-over to today 00:00 UTC, so only today's rows are involved.
3. Generate notifications by real use on a record made for testing, to yourself.
4. For an end-to-end run with another app (Cockpit), use an account that the app's writers never notify on their own (in the worked example, the scripts skip `@example.com` addresses), insert a few rows for that address by hand, send them through the local push route, and check them in both apps. Then delete them.

Compare with production side by side as the same person before proposing go-live: the same items, order, times, read state and links. The user will.

## Choosing the switch-over time

The time must not be earlier than the moment production starts using Pigeon. Everything written after it and not yet sent **will** be sent, with Pigeon's own (current) time, which is what other apps show.

- Go-live day at 00:00 UTC is a good value: a few hours of today's notifications are sent late, nothing older.
- Use the **same value** locally and in production. A trial with an earlier time sends older rows; they then exist in Pigeon for good. (The list copes: rows already sent are left out of the table part. But other apps show them as new.)
- If a trial already sent rows from before the real switch-over, either leave them (they match what production will show once those rows are in Pigeon) or, with the user's explicit grant, remove them from Pigeon and clear their sent mark.

## Go-live, in order

Each step leaves production working if the next one is delayed.

1. **Pigeon is ready:** the sub-tenant and key exist, the in-app channel is on, the template is live. If the work needed a change in Pigeon or its package, that is merged, the package is published, and **both** Pigeon's app and its worker are deployed.
2. **The column exists** on the notifications table, added with whatever the app uses for schema changes, after the user's go-ahead (in the worked example a small tool: `status` to look, `apply` to add). Nullable, no default, no existing row touched.
3. **Deploy the app** with the code, `COMMUNICATION_URL` and `COMMUNICATION_API_KEY`, and the switch-over **unset**. Nothing changes for anyone. Confirm the app still behaves as before.
4. **The event endpoint:** the user registers it and adds `COMMUNICATION_EVENTS_SECRET` right away. Pigeon gives up on an event after a few tries and alerts its operator, so do not leave the endpoint registered without the secret deployed.
5. **Set `PIGEON_CUTOVER`** and redeploy. On a platform that writes environment variables into the build (Amplify with an `.env.production` step), a changed variable needs a new build to take effect.
6. **Check the bell** as yourself against how it looked before, and open the settings page.
7. **Script writers, if any:** `PIGEON_PUSH_SECRET` into the deployment (user) and redeploy, so the push route answers 401 instead of 404; the sandbox may call the app; the scripts are deployed. These three can come in any order, because the scripts ask nothing until switched on. Then `on`, and one real event, timed. Details in `backend-scripts.instructions.md`.
8. **Clean up** test data and report.

Merging: keep each part on its own branch until its tests pass, then merge. A push to the main branch usually starts a production build; say so before pushing.

## Verifying

By effect, never by assumption. Useful read-only checks:

```text
Is the app using Pigeon?         GET the list as a signed-in person: the answer has "pigeon": true
Is the push route deployed?      POST it with no Authorization: 404 = no secret deployed, 401 = deployed
Does the app accept my secret?   POST with it and a well-formed id that names nothing: 200 {"sent":0}
Was a row sent, and how fast?    the row's sent mark minus its created_at
Is it in Pigeon?                 inbox.list(personId) and look for the link that names the row
Did the scripts deploy?          read each live script back and compare with the repository, byte for byte
```

A timing check worth keeping as a script: make one event, poll the row until its sent mark is set, then poll `inbox.list` until an item's link contains the row id, printing the seconds for each. In the worked example that was 1.4 seconds to "sent" and under 4 to "listed"; yours depends on the backend and on how busy Pigeon's worker is.

Be exact about what you verified and what you did not. "The comment and status scripts were exercised live; the other four are covered by tests and have not fired for real yet" is a correct report. "Everything works" is not, unless everything was exercised.

Runtime logs of the deployment or of the backend may not be readable with the tools you have. Find out early, and do not let a plan depend on them.

## What is still waiting

After go-live, count the rows written since the switch-over whose sent mark is empty, and how many people they are for:

```text
filter: created_at >= <switch-over>  AND  sent mark is empty
group by: recipient, kind
```

Right after switching immediate sending on, this is the backlog from before it: rows whose person has not opened the app. It drains on its own: when the person opens the app, or when anything new happens on the same record (a push by record sends all of that record's unsent rows).

Do **not** sweep the backlog to Pigeon on your own. It sends notifications to other people, and they appear in other apps with the current time. Show the user what is waiting (who, how many, which kinds) and let them decide. In the worked example the user looked at the list and chose to leave it.

If the count keeps growing, a writer has no send step, or the push is failing: find which kinds are waiting and look at that writer.

## Cleaning up test data

Test notifications sit in real people's bells until removed, in the app's table and in Pigeon.

In the app's own data: delete the test rows and whatever made them (a test comment), by id, and check nothing else points at them.

In Pigeon's data there is no "delete a message" in the app's API. Removing test messages means deleting rows in Pigeon's own data service. **If you or the user do not have that access, do not look for a way round:** give Pigeon's operator the row ids of the test (they are in each message's reference) and ask them to remove those messages. Keep test sends few for this reason, and send them to yourself.

Where the user does operate Pigeon, it needs their **explicit grant for exactly that**, and care:

1. **List first, read-only.** Find candidate messages by the app's API client id and time. A message's link to the app's row is in `caller_reference.notificationId` (not `reference`). When filtering by time use `accepted_at`: `date_created` is empty on these rows.
2. **Classify strictly.** A message is yours to delete only when it names one of the exact row ids of your test. Anything you cannot place is kept. Print what is kept as well as what would go, and read the list before deleting.
3. **Back up** the message and its dependent rows to a file.
4. **Delete the dependents first, then the message:** `comm_inbox_items` (linked by `message_ref`), `comm_provider_refs`, `comm_message_events`, `comm_deliveries` (linked by `message`), then `comm_messages`.
5. If the app's rows stay (a reset, not a test), clear their sent mark so they are in a known state.

A first pass in the worked example read the wrong field and classified every message of the app, including a real one from another person, as test data. It was caught because the list was read before anything was deleted. Never run the list and the delete in one step.

A person's consent history is not test data to tidy: if a test account opted out and in, leave it and say so.

## Rollback

| What | How | Effect |
|---|---|---|
| Everything | Unset `PIGEON_CUTOVER`, redeploy | The bell reads the table again. Nothing is lost: every row was written all along. Notifications already in Pigeon stay there, visible in other apps. |
| Immediate sending from scripts | `off` (delete the one row) | Scripts ask nothing. Rows reach Pigeon when their person opens the app. No deploy. |
| One script | Revert its commit and deploy the scripts again | Prefer this to restoring a backup directory, which may also restore unrelated settings that changed since. |
| Read events | `PATCH` the endpoint to `paused` | The listing still brings the mirror in line. Do not remove the secret instead: the route would answer 404 and every event would be retried, given up on and reported to Pigeon's operator. |

After a rollback and a later second go-live, keep the original switch-over time if rows were already sent under it, so nothing in between is skipped. Nothing is sent twice either way: the sent mark prevents it. (The idempotency key is a second guard only for a while: Pigeon remembers keys per API client for a week by default, so do not lean on it after a key was replaced or for old rows.)

## What to tell the user at the end

State plainly:

- what is live, since when, and with which switch-over time;
- what you exercised for real, with timings, and what is covered by tests only;
- what changed that a person can notice (announcements in the bell, the settings switch, notifications in other apps, the first-text-stays rule for updated rows, the unread limit);
- anything fragile that someone else controls (a hand-made allow-list entry on a host);
- what is still waiting to be sent, and that it drains on its own;
- how to switch each part off.
