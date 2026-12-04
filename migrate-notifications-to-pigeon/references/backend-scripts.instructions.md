# Writers that cannot hold the key: database hooks, sandboxed scripts, other services

In many apps most notification rows are not written by the app's own code. A hook in the data service fires when a record is saved and writes the rows itself. Such a writer cannot send to Pigeon: it must not hold Pigeon's key, and often it cannot read the app's settings at all. So it does one small thing after its own work: it asks the app to send what it just wrote.

The shape, the rule "ask only when a new row was written" and the tests apply to any such writer. The samples and the way the secret is stored are those of the Buildpad data service (DaaS) runtime hooks, where this was built and proven; "Another kind of writer" says what carries over, and the last section is what that sandbox allows.

## Contents

- The shape
- The step, as one block
- Ask only when a new row was written
- Where each script calls it
- Keeping the copies the same
- Where the script finds the address and the secret
- Switching it on and off
- Rolling it out
- Another kind of writer
- Buildpad data service (DaaS) runtime hooks: what the sandbox allows

## The shape

```
script: saves its rows  ->  does whatever else it did (an email)  ->  POST <app>/api/internal/notifications/push
                                                                        Authorization: Bearer <push secret>
                                                                        { "subject_id": "<the record it wrote about>" }
app:    reads the unsent rows of that record from the table  ->  sends each to Pigeon  ->  marks them sent
```

The script names the record, not the rows. It need not know the ids of what it inserted (many insert APIs do not return them), and one call covers every recipient.

If the call fails for any reason, nothing is lost: the rows are saved, and each is sent when its person next opens the app (`pushUnsentFor`), or the next time any script asks about the same record.

## The step, as one block

Sandboxes usually have no imports, so the step is the same block pasted into each script, fenced by two marker comments. This is the block from the worked example, for a runtime that offers `services.supabase` (a raw database client) and `services.fetch`. Adapt the two calls to your runtime and keep everything else.

```js
// --- pigeon push step (the same in every notify script: pigeon-push-step.test.ts) ---
// From the switch-over on, a notification also goes to Pigeon at once. This script cannot hold Pigeon's key, so it
// asks the app to send what was just written about this record: one call, to the address and with the password kept
// in the push-target collection. No row there, nothing is asked. It runs last and never throws: the rows are saved
// either way, and the app sends whatever did not get through when its person next opens it.
async function sendToPigeon(subjectId) {
  try {
    if (!subjectId) return;
    const { data } = await services.supabase.from('myapp_pigeon_push').select('url,secret').limit(1);
    const target = data && data[0];
    if (!target || !target.url || !target.secret) return;
    const init = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + target.secret },
      body: JSON.stringify({ subject_id: String(subjectId) }),
    };
    if (typeof AbortSignal !== 'undefined' && AbortSignal && typeof AbortSignal.timeout === 'function') init.signal = AbortSignal.timeout(4000);
    await services.fetch(target.url, init);
  } catch (err) {
    console.error('pigeon push not sent', err && err.message);
  }
}
// --- end of pigeon push step ---
```

What matters in it:

- **It never throws and never logs the secret.** Only the error's message.
- **It gives up after four seconds,** so a slow answer cannot push the script past its own time limit. The guard around `AbortSignal.timeout` is there because not every sandbox has it.
- **No row, no call.** That is the on/off switch, and it is why the scripts can be deployed long before anything is switched on.
- **It runs last,** after the script's own rows and emails, so it can only ever add to what the script did.

## Ask only when a new row was written

Most notify scripts avoid duplicates: a second comment while the first notification is unread updates that row instead of adding one. An update is not a new notification, and Pigeon already has the one that was sent. So each script calls the step only when it inserted something:

| What the script did | Call the step? |
|---|---|
| Inserted one or more rows | Yes, once |
| Only updated an existing unread row | No |
| Found the row already there (a retry, a concurrent run) | No |
| Decided to notify nobody | No |
| The insert failed | No |

Calling it anyway would not break anything (the app sends a row once), but it costs a request per event, and the tests below are much clearer when "asked" means "wrote".

A consequence to tell the user: when a row is updated after it was sent, another app that shows the notification keeps the **first** text, while the app's own bell shows the row's **latest** text.

## Where each script calls it

Track whether this run wrote a row, then call the step once at the end. Three patterns cover almost every script:

```js
// 1. A list of recipients decided up front.
const rows = recipients.map((r) => ({ /* ... */ }));
await addNotifications(rows);
/* the script's own email, as before */
if (rows.length > 0) await sendToPigeon(recordId);

// 2. One row per recipient, each inserted or folded into an unread one.
let wrote = false;
for (const [email, r] of recipients) {
  if (open.length) { await update(/* ... */); continue; } // folded: nothing new
  await insert(/* ... */);
  wrote = true;
}
if (wrote) await sendToPigeon(recordId);

// 3. "Insert unless it is there": make the helper say whether this run wrote it.
async function ensureNotice(row) {
  if (await exists(row)) return false;
  const { error } = await insert(row);
  if (error && !isUnique(error)) throw error;
  return !error; // a unique-key clash means another run wrote it, and that run asks
}
const wrote = await ensureNotice(row);
if (wrote) await sendToPigeon(recordId);
```

In pattern 1 the list may include rows that the insert then skipped as duplicates; the call is still correct, because the app sends only what is unsent.

## Keeping the copies the same

Run the scripts' real source in tests (compile the file's text into an async function and hand it a fake `services` and `console`). Then one test file pins the step down:

```ts
const START = '// --- pigeon push step (the same in every notify script: pigeon-push-step.test.ts) ---';
const END = '// --- end of pigeon push step ---';
const WITH_STEP = ['notify-a-hook.js', 'notify-b-hook.js' /* every script that has it */];

it('is in every script that writes a notification', () => {
  const writers = fs.readdirSync(__dirname).filter((f) => f.endsWith('-hook.js') && /from\('notifications'\)[\s\S]{0,400}?\.insert\(/.test(read(f)));
  expect(writers.sort()).toEqual([...WITH_STEP].sort());
});

it('is the same block in every script that has it, once, and each script uses it', () => {
  const blocks = WITH_STEP.map(blockOf); // the text between the markers, each line trimmed
  for (const [i, block] of blocks.entries()) expect(block, WITH_STEP[i]).toBe(blocks[0]);
  for (const file of WITH_STEP) {
    const source = read(file);
    expect(source.split(START).length - 1, file).toBe(1);
    const outside = source.slice(0, source.indexOf(START)) + source.slice(source.indexOf(END));
    expect(outside, file).toMatch(/await sendToPigeon\(/);
  }
});
```

Lines are trimmed before comparing because some scripts wrap their whole body in a `try` and indent the block. The first test is the one that pays for itself: a script added next year without the step fails it.

Then test the block itself (asks once with the bearer secret and only the record id; asks nothing with no row or an incomplete row; never throws; never logs the secret), and each script's use of it (asks once however many people were told; nothing when it only updated; nothing when nobody was told; nothing while not set up; everything else unchanged when the call is refused).

## Where the script finds the address and the secret

A writer with a secret store or configuration of its own keeps the address and the secret there. A script that has neither and cannot read the app's settings (the data service's hooks) reads them from the database: **one small collection with one row**, `url` and `secret`.

- **No permission for any role**, and not registered for tenant scoping. Only the service credentials and the scripts' raw client can read it. Check after creating it that the permission count is zero.
- The secret is the same value as `PIGEON_PUSH_SECRET` in the app's deployment.
- It is created **empty**. An empty collection is "off".

Is it acceptable to keep a secret in a table? Here, yes, and say why to the user: the secret opens one route that takes ids only and can do nothing but send a row that already exists to the person it was written for, once (see "What a leaked push secret can do" in `sending.instructions.md`). Pigeon's own key never goes there.

## Switching it on and off

Give the repository a small tool with four commands, so no one edits the collection by hand:

| Command | What it does |
|---|---|
| `status` | Reads only: does the column exist, does the collection exist, how many permissions (must be 0), is a row there. Prints "Nothing was written." |
| `apply` | Adds what is missing (the column, the empty collection), then verifies. Never touches a row. |
| `on` | Writes the one row: the app's push address, and the secret read from the local environment file. Verifies one row with both values. Prints that the password is set, never the password. |
| `off` | Deletes the row. Verifies none is left. |

Before `on`, confirm the running app accepts the same secret the tool is about to write: call the push route with it and a well-formed id that names nothing, and expect `200 {"sent":0}`. A mismatch otherwise shows up only as scripts whose calls are silently refused.

## Rolling it out

The first three can come in any order, because nothing is asked until the row exists:

1. Merge the scripts with the step, deploy them. With no row in the collection they behave exactly as before. Use a deploy tool that backs up the live code first and reads each script back byte for byte.
2. Put `PIGEON_PUSH_SECRET` in the app's deployment (the user does this) and redeploy. Confirm the route answers 401 instead of 404.
3. Make sure the sandbox may call the app (last section).
4. `on`.
5. Trigger one real event on a record made for testing and time it: row written, row marked sent, notification listed by Pigeon. In the worked example: about 1 s, 1.4 s and under 4 s.
6. Remove the test data (`rollout.instructions.md`).

If there are many scripts, do the most watched kinds first (mentions, comments, assignments), verify, then the rest. Until a script has the step, its rows still reach Pigeon when the person opens the app, so a partial rollout is never wrong, only slower.

## Another kind of writer

A database trigger, a queue worker, a scheduled job, another service: the same four things carry over.

- **The call:** after its own work, one `POST` to the app's push route with the bearer secret and the record's id (or the row ids, when it has them). With a time limit, inside a catch.
- **The gate:** only when it wrote a new row.
- **The secret:** in that writer's own secret store or configuration, never in its source. Only where the writer has none does a locked-down table make sense.
- **The switch:** something that turns the call off without a deploy (a missing value means "ask nothing").

A writer that cannot make an HTTP call at all (a plain database trigger) needs nothing: its rows are sent when their person opens the app, or when a writer that can call asks about the same record. If that is too slow, move the call to whatever in the app causes the trigger to fire.

## Buildpad data service (DaaS) runtime hooks: what the sandbox allows

As found on one Supabase-backed data service. Treat each as something to confirm on yours with the probe below, not as a specification:

- **A hook does not see the app's settings.** The app's secrets are not in its environment (the runtime may offer a short list of the data service's own variables; the app's are not among them), hence the collection above.
- **`services.fetch` reaches only the hosts in the data service's `EXTENSION_ALLOWED_DOMAINS`.** A call to any other host throws "Fetch to <host> is not allowed", which the step catches and logs. The app's public host must be on that list. It is a setting of the data service's own deployment, not of the app and not in the app's repository. Where the platform has no screen for it, someone with access to the data service's host adds the host to that variable and restarts the data service's container. Two cautions for the user: a platform that rebuilds the container may lose a hand-made change, so ask the platform's owner to make it permanent; and nobody should paste the host's environment file into a chat.
- **`services.supabase` is the raw client:** no tenant scoping, no permission checks, and its writes do not fire hooks again. A raw insert gets no default for a created-at column that the API would have filled, so the scripts set it themselves.
- **Hooks have a time limit** (8 to 15 seconds in the worked example). The step's four-second cap keeps it inside.
- **How to probe the sandbox without touching a real hook:** create a temporary cron job whose code makes the same `services.fetch` call and returns the status or the error text, run it once by hand and read its result (in the worked example, `POST /cron/{id}/run` and then `/cron/{id}/history` on the data service's API), delete it. Asking the app's push route with no secret is a safe probe: "reached, status 404" or "401" proves the host is allowed; "not allowed" lists the hosts that are.
- **The runtime's logs may not be readable** with the tools at hand. Do not plan on them: verify by effect (the row's sent mark, Pigeon's list).
