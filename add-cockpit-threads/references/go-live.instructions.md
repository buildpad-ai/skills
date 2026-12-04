# Going live

The order matters: each step is harmless on its own, and Cockpit keeps showing the stored copies until the last switch is on. Everything is reversible by unticking two boxes, and marking done by turning the app's own switch off.

## Contents

- Try it locally
- The order
- Who does what in Pigeon
- The live checks
- Switching it off
- Afterwards

## Try it locally

Before anyone touches Pigeon, call the running app as Pigeon would, with `scripts/send-thread-request.mjs` (next to this skill's `SKILL.md`). It signs the request with the events secret, sends it, and prints the status and the answer.

```bash
# a read
node .claude/skills/add-cockpit-threads/scripts/send-thread-request.mjs \
  --url http://localhost:3000/api/communication/events \
  --ref feedback:6c1f0e2a-6d1b-4c55-9f0e-1f3a2b7c9d10 --person you@example.com

# a reply (sending it twice with the same --action-id must leave one comment)
node .claude/skills/add-cockpit-threads/scripts/send-thread-request.mjs \
  --url http://localhost:3000/api/communication/events \
  --ref feedback:6c1f0e2a-6d1b-4c55-9f0e-1f3a2b7c9d10 --person you@example.com \
  --action comment --text 'Checking **now**' --action-id 3b8c1f2e-0d6a-4f5e-9c11-2a7d4e6f8b90
```

It reads the secret from `COMMUNICATION_EVENTS_SECRET`, or from `.env.local` in the folder you run it from; it never prints it. `--check` also runs the answer through `threadCheck` from the project's `@xtremax/pigeon/thread`. Other actions: `--action react --target <comment id> --emoji 👍 --on true|false`, `--action edit --target <id> --text …`, `--action delete --target <id>`, `--action complete` (no other fields; for a thread the app flags, with its switch on locally), and `--file path/to/picture.png` (up to 3) on a reply.

For marking done, run the `complete` case against a test thread the app flags: `--action complete` on an open one is accepted and the answer shows `completion: { state: 'done' }` without `'complete'`; sent again with the same `--action-id` it is accepted and writes nothing; as a person who may not complete it, `not_permitted`; on a thread the app does not flag, or with the switch off, `invalid_input`. Add `--check` to run the answer through `threadCheck`.

A local app usually talks to a shared data service. Use a test thread of your own, and delete what the test wrote afterwards.

## The order

1. **Package.** `@xtremax/pigeon` 0.8.1 or later (0.10.0 or later to let people mark threads done) and `zod` 4 in the app.
2. **Fields.** `cockpit_action_id` (unique) on the comments table, and the read-mirror columns if they are new. Look first (a `status` that writes nothing), then add (an `apply`), then check again that the field is there, may be empty and is unique. Write it as a small script with `status` and `apply` that reads the fields from a spec file (`integrate-with-pigeon/data-model/level-3.spec.json` is one). The app's owner decides when to apply on a data service shared with production.
3. **Secrets and switches** on the deployment, before the code that reads them: the picture-link secret if pictures are signed, `PIGEON_ACCEPTS_DETAIL=true` once the Pigeon the app sends to takes `detail`. Not yet the switch for marking done: it waits for step 9. On AWS Amplify, also echo each server variable into `.env.production` in `amplify.yml`, or the server never sees it.
4. **Deploy** the app (merge to `main`; Amplify builds and deploys).
5. **Carry-over**, if the read mirror is new: the one-time run of `migrate-notifications-to-pigeon` (`references/read-sync.instructions.md`).
6. **Thread requests on**: the endpoint registered if the app has none, and the two types ticked (next section).
7. **Acting on**: the grant in Pigeon's console, then the key test in Cockpit.
8. **The live checks**, on a test tenant first.
9. **Marking done**, if the app flags threads as completable. First make sure the Pigeon the app answers accepts Thread Detail v3 (ask its operator): an older Pigeon reads a v3 answer as no answer, and every flagged thread falls back to the copy. Then turn on the app's own switch (for example `PIGEON_THREAD_COMPLETE=true`; on Amplify, echoed into `.env.production` too), redeploy, and run the checks for marking done below. Never the other way round. Pigeon has no setting of its own for it: **Thread actions** and **Act across apps** already cover completing.

## Who does what in Pigeon

| Step | Who | Where | Effect |
|---|---|---|---|
| Register the events endpoint `https://<app>/api/communication/events` for the app's API client, if not done already (the API client's page says "This client has no events address" until then) | Pigeon operator | The console: **Delivery › API clients**, the app's client, **Events address**, then **Register the address**. The same action is `PUT /api/admin/v1/api-clients/{clientId}/endpoint` with `{ "url": "https://…" }` | The answer holds the signing secret (`whsec_…`) **once**; the user puts it in the deployment as `COMMUNICATION_EVENTS_SECRET` and redeploys |
| Under "Events it asks for", tick **Read and unread**, if the app keeps a read mirror (level 2) | Pigeon operator | The API client's page in the console | `inbox.read_changed` reaches the app |
| Tick **Thread reads** and **Thread actions** | Pigeon operator | The API client's page | Cockpit's live reads and actions reach the app. Until then Cockpit shows the copy, read-only |
| Grant **Act across apps** (`inbox:act-across`) to the tenant's Cockpit key | Pigeon admin | The tenant's keys | Pigeon relays actions from that Cockpit |
| Test the key again | Tenant admin | Cockpit's settings, where the key was entered | Cockpit reads what the key may do from that test; until it is run again, threads stay read-only |

The grant is per tenant: a tenant whose Cockpit key lacks it sees live threads without a reply box. None of these are steps the coding agent can do; list them for the user with who does each.

## The live checks

Sign in as a real person of a test tenant, with the user's own sign-in (never enter a password for them). For each, look in Cockpit **and** in the app.

| Check | Expected |
|---|---|
| Open a notification of a thread that got a comment after it was sent | A short loader, then the live thread including the newer comment, with a reply box |
| Reply with **bold**, a list and an @mention picked from the list | The comment shows in the app with the person as author, formatted, and the mention is the app's own mention; the mentioned person gets the app's usual notification; the replier does not |
| Mention someone you can mention in the app but who never took part | They are in Cockpit's list too |
| React, then remove the reaction | Both show in the app; a repeat of either changes nothing |
| Edit your reply | The app shows the new text, marked edited; anything Cockpit could not show (pictures in the body) is still there |
| Reply with a picture | Stored as the app's own attachment; the thumbnail shows in Cockpit |
| Reply with a file the app does not take, or a renamed file | Refused, nothing stored |
| Delete your reply | Gone in the app |
| Someone else's comment | No edit or delete offered unless the app offers them to this person |
| A person who cannot see the thread opens a notification about it (remove their access first) | "No longer available" |
| Read and unread in Cockpit | The app shows the same, at once; and the other way round |
| Open a thread | Its notification's read state does not change by reading the thread |
| After step 9, on an open thread the app flags, as a person who may complete it: **Mark as done**, then confirm | The record is done in the app, exactly as when done on the app's own page; Cockpit shows it done, without **Mark as done**; others are notified as the app does, the person is not |
| The same thread as a person who may see it but not complete it | Its state shows, with no **Mark as done** |
| A thread the app does not flag, whatever its status | No **Mark as done** and no done state |

The first read right after a deploy may fall back to the copy (a cold start past 8 seconds); open it again. If it happens on warm reads, the read is too slow.

## Switching it off

- **Everything:** untick **Thread reads** and **Thread actions**. Cockpit shows the stored copies, read-only. Nothing in the app needs undoing; the fields stay and are harmless.
- **Acting only:** remove **Act across apps** from the tenant's Cockpit key and test the key again in Cockpit. Threads stay live, read-only.
- **Copies:** set `PIGEON_ACCEPTS_DETAIL` to anything but `true` and redeploy; notifications go without a thread.
- **Marking done only:** set the app's switch (for example `PIGEON_THREAD_COMPLETE`) to anything but `true` and redeploy. Flagged threads return to v2, live with replies and reactions, and Cockpit no longer offers **Mark as done**. What was marked done stays done.

## Afterwards

- Pigeon keeps one audit row per relayed action, completions included (`comm_thread_actions`: who, which notification, which action, the outcome; no text, no files). An operator can see them.
- Pigeon limits actions, completions included, to 300 an hour per person in a tenant; above it Cockpit says so.
- When the app's thread screens change (a new reaction set, a new file type, a new role), change the adapter in the same pull request: the offers must keep matching the app's own view.
