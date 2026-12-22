---
name: Engine Workflow Operations
description: Engine projects only — published workflow versions, remark-required commands, commands for the current user, owning team with assignee and inbox, state timers and their events, working calendars, transactional state write-back, per-record rights, permission by state as a managed permission set, and server-side field validation, with an end-to-end application-review example.
applyTo: "**/*.{ts,tsx,json}"
---

<!-- buildpad-backend-file: engine -->
<!-- backend-gate:begin v1 -->
**Establish the backend first.** A Buildpad project's backend is either the Buildpad Engine or
Supabase, and some parts of this file hold for one of them only. Before you act on anything in
this file, find the backend with these steps, in order, and stop at the first step that answers:

1. Read `.buildpad/project.json` at the project root. If it is JSON and its field `backend` is
   `"engine"` or `"supabase"`, that is the backend. If `.buildpad/backend-answer.json` names the
   other backend, tell the developer the two files disagree, and follow `.buildpad/project.json`.
2. Otherwise read `.buildpad/backend-answer.json` in the same way; if its `backend` is
   `"engine"` or `"supabase"`, that is the backend.
3. If a folder named `supabase` at the project root holds a file named `config.toml`, or holds a
   folder named `migrations` that holds a file whose name ends in `.sql`, the backend is Supabase.
4. Otherwise ask the developer once: "Is this project's backend the Buildpad Engine or
   Supabase?" Write the answer to `.buildpad/backend-answer.json` as
   `{"buildpadBackendAnswer": 1, "backend": "engine"}` or
   `{"buildpadBackendAnswer": 1, "backend": "supabase"}`, and ask the developer to commit that
   file. Do not add it to `.gitignore`. Never write `.buildpad/project.json`.

To find the backend, do not open an environment file (`.env`, `.env.*`) or an MCP configuration
file, and do not call a tool that returns project credentials.

Then follow only the parts for that backend. A part starts at a line that holds only a comment
whose text is `buildpad` + `-backend: engine` or `buildpad` + `-backend: supabase`, and ends at the
next line that holds only a comment whose text is `/buildpad` + `-backend`. A comment that merely
mentions a backend is not a part. A file whose first line, after any front matter, holds only a
comment whose text is `buildpad` + `-backend-file: engine` (or `supabase`) holds for that backend
only, and so does every file in a folder named `engine-only` or `supabase-only`. Skip the other
backend's parts and copy no code from them; everything else holds for both. On an Engine project, when this file says that
something is not available, tell the developer so and stop: do not build a substitute.
<!-- backend-gate:end -->

# Engine Workflow Operations

On an Engine project, a workflow can do more than move between states. This file covers what it
adds:

- published, numbered versions;
- a remark that a command can require;
- the list of commands the signed-in user may run now;
- an owning team for each state, with an assignee and an inbox;
- due-date, reminder and inactivity timers, with events;
- the state field written in the same transaction as the transition;
- the user's rights on one record.

Every feature is opt-in. A definition that uses none of them behaves as before.

**Naming.** The person working on an instance is its *assignee*. "Assignment" already means the
workflow-to-collection binding (`daas_wf_assignment`, `/api/workflow-assignments`, the MCP tool
`workflow_assignments`). Never call the assignee an assignment, in code or in text.

The application calls the routes below with the signed-in user's token. The CLI's catch-all route
`app/api/[...path]/route.ts` forwards them. In an app without it, write one forwarder for each
route, as the `create-api-route` skill does for `/api/workflow/transition`.

## The definition document

```json
{
  "initial_state": "submitted",
  "day_counting": "working",
  "calendar": "sg-office",
  "states": [
    {
      "name": "submitted",
      "isEndState": false,
      "owner": { "role": "<Case Officer role id>", "scope_field": "scope_node" },
      "timers": { "due_days": 5, "remind_days_before": [2], "inactive_days": 10 },
      "commands": [
        { "name": "approve", "next_state": "approved", "policies": ["<officer policy id>"], "actions": [] },
        { "name": "return",  "next_state": "returned", "policies": ["<officer policy id>"], "actions": [], "remark_required": true },
        { "name": "reject",  "next_state": "rejected", "policies": ["<officer policy id>"], "actions": [], "remark_required": true }
      ]
    },
    { "name": "returned", "isEndState": false,
      "commands": [{ "name": "resubmit", "next_state": "submitted", "policies": ["<applicant policy id>"], "actions": [] }] },
    { "name": "approved", "isEndState": true, "commands": [] },
    { "name": "rejected", "isEndState": true, "commands": [] }
  ]
}
```

| Member | Where | Meaning |
|---|---|---|
| `remark_required` | command | Defaults to false. When true, the transition refuses the command unless it has a remark that is not blank (400). |
| `owner.role` | state | A role id. The people who hold that role are the state's team. |
| `owner.scope_field` | state | Optional. A field on the record that holds a scope node (a uri path, or a node id). The team is the role held at that node, at an ancestor, or at the root. Without it, everyone who holds the role is in the team. |
| `timers.due_days` | state | Due this many days after the instance enters the state. Sends `workflow.overdue` once. |
| `timers.remind_days_before` | state | Sends one `workflow.due_soon` at each point. Each number must be below `due_days`. |
| `timers.inactive_days` | state | Optional. Sends `workflow.inactive` once, this many days after the last move. |
| `day_counting` | document or `timers` | `calendar` (the default) or `working`. |
| `calendar` | document or `timers` | A calendar key, only with `working`. Absent means the built-in `default` (Monday to Friday, UTC, no holidays). |

Periods are whole days from 0 to 3650. A malformed `owner` or `timers`, or a calendar key that the
tenant does not have, is refused with 400 at save and at publish.

## Versions (opt-in)

- Create or update the definition with `"versioned": true`. The Engine publishes v1 and attaches
  the running instances to it. From then on, `workflow_json` is the draft.
- `POST /api/workflows/:id/publish` with `{ "note": "…" }` freezes the draft as the next number.
  It needs the update grant on `daas_wf_definition`, and the draft must be a closed machine (every
  `next_state` exists, the initial state exists, and no command name is used twice in a state).
- New instances start on `current_version`. A running instance keeps its `definition_version`.
- `GET /api/workflows/:id/versions` lists the versions, each with `current` and
  `running_instances`. `GET /api/workflows/:id/versions/:n` reads one with its `workflow_json`.
- Versioning cannot be turned off once a version exists (400).
- MCP: `daas_publish_workflow` (`workflow_id`, `note`) and `daas_workflow_versions`
  (`workflow_id`, optional `version`).

## Commands for me, and the remark

```http
GET /api/workflow-instances/:id/commands
```

```json
{ "data": [
  { "name": "approve", "next_state": "approved", "remark_required": false },
  { "name": "return",  "next_state": "returned", "remark_required": true }
] }
```

This uses the same permission check as the transition, so show exactly these buttons. With
`?include_unavailable=true` it lists every command of the current state, each with `available` and
a `reason` (`not_permitted` or `next_state_missing`), to explain a missing button. Do not
work the list out in the browser from the definition and the user's policies.

```http
POST /api/workflow/transition
{ "workflowInstanceId": "<id>", "commandName": "return", "remark": "Please attach the latest income statement." }
```

The Engine answers 200 `{ "message": "Successfully transitioned workflow state" }`. Without the
remark, it answers 400 `Command "return" requires a remark`. A remark is at most 4000 characters,
and it is stored on the history row (`GET /api/workflow-instances/:id/history`, member `remark`).
MCP: `daas_workflow_commands` (`instance_id`), and `daas_trigger_transition` (`instance_id`,
`command_name`, `remark`), whose answer includes `history_id`.

## State written in the same transaction

Give the binding a `state_field`:

```json
{ "workflow": "<definition id>", "collection": "cls_applications", "state_field": "workflow_state" }
```

Send it to `POST /api/workflow-assignments`, or through the MCP tool `workflow_assignments`. Each
transition then writes that field in the same transaction as the instance and its history row:

- If the write fails, the answer is 500 and nothing changes.
- If another transition moved the instance first, the answer is 409.

Without `state_field`, the write-back stays best effort, as before.

Naming `state_field` also makes the Engine the column's only writer:

- The `POST /api/items/:collection` answer already carries the initial state in the column.
- A PATCH by a caller who is not an administrator that sends the column is refused with 403
  `WORKFLOW_STATE_FIELD_PROTECTED`, whatever the role's update grant says; only a transition moves
  the state. You do not have to take the column out of each role's update fields (doing so is
  harmless). Do not put the state column in a form as an editable field.
- On an Engine that predates this (a PATCH of the column succeeds), take the column out of every
  role's `update` fields instead.

## Team, assignee and inbox

| Route | Who may call it |
|---|---|
| `POST /api/workflow-instances/:id/claim` | A team member, on an unassigned instance (409 if it is taken) |
| `POST /api/workflow-instances/:id/release` | The current assignee |
| `POST /api/workflow-instances/:id/assign` `{ "assignee": "<user id>" \| null }` | A team member or the current assignee; the target must be a member |
| `POST /api/workflow-instances/reassign` `{ "filter": { "assignee", "role", "scope", "state", "workflow" }, "assignee" }` | As for assign, at most 500 instances; answers `{ reassigned, unchanged, skipped[{id, reason}] }` |
| `GET /api/workflow-inbox?view=mine\|team&fields=a,b&workflow_id=&state=&collection=&limit=&offset=` | Any signed-in user; membership decides what is listed |

Things to know:

- There is no supervisor permission: membership is the authorisation. An administrator must be a
  member to claim.
- Moving to a state with a different team clears the assignee.
- Each change is a history row with `kind` (`claim`, `release` or `assign`), `assignee_from` and
  `assignee_to`.
- Instances include `owner_role`, `owner_scope`, `assignee`, `assigned_at`, `due_at`,
  `next_reminder_at` and `inactive_at`.
- The inbox is sorted by `due_at`, with instances that have no due date last.
- `item` holds the `fields` the user's own read grant allows, and is `null` when the user cannot
  read the record.

MCP: `daas_workflow_inbox` (`view`, `fields`, …) and `daas_workflow_assignee` (`action`: `claim`,
`release`, `assign` or `reassign`).

In the application, use the stock `WorkflowInbox` (`fields`, `showFilters`, `enableBulkReassign`)
and the `useWorkflowInstances()` hooks `claimInstance`, `releaseInstance`, `assignInstance` and
`reassignInstances`, as step 7 of the example below shows. Do not call these routes with `fetch`
from a page.

## Timers and their events

- When a definition that has timers is saved or published, the Engine creates the tenant's
  **Workflow timers** cron job. It runs every minute and has `managed_by: "workflow-timers"`.
- Never create that job yourself, and never try to edit, deactivate or delete it: the Engine
  answers 409. Run Now is allowed.
- The job calls `services.workflows.runTimers()`, the in-process path to
  `POST /api/workflows/timers/run` (administrators only).
- Each point is published once, as one of these action events: `workflow.due_soon` (one per
  reminder point), `workflow.overdue` or `workflow.inactive`.
- `workflow.transition` (every transition) and `workflow.assignee` (every assignee change) are
  published after each commit.

Subscribe with an ordinary action hook (the `hooks-extensions` skill). The payload is
`meta.payload[0]` and carries ids only. Read the record with `services.items` if the hook needs
it:

```js
// Extension: event "workflow.overdue", type "action"
const e = meta.payload[0];
// { instance_id, workflow, collection, item_id, version_key, definition_version, state, due_at, inactive_at }
const app = await services.items(e.collection).readOne(e.item_id, { fields: ['title', 'applicant_name'] });
await services.mail().send({
  to: 'case-officers@example.org',
  subject: 'Overdue: ' + app.title,
  text: app.applicant_name + "'s application has been in " + e.state + ' since before ' + e.due_at + '.',
});
```

```json
// workflow.transition payload
{ "instance_id": "…", "workflow": "…", "collection": "cls_applications", "item_id": "…", "version_key": null,
  "command": "reject", "from_state": "submitted", "to_state": "rejected", "terminated": true,
  "definition_version": 3, "history_id": "…", "transitioned_by": "…", "state_written_in_transaction": true }
```

**Working calendars.** `/api/workflow-calendars` (administrators only) holds
`{ key, name, timezone, working_days: [1..7], holidays: [{ date, name }] }`. A key is fixed after
create, and a calendar that a definition still names cannot be deleted (409).
`POST /api/workflow-calendars/preview` with `{ from, days, day_counting, calendar }` is open to any
signed-in user. It answers `due_at` and `skipped_dates`, so a form can show "due on …" before
anything is submitted. MCP: `daas_workflow_calendars` and `daas_workflow_due_preview`.

## The user's rights on one record

```http
GET /api/permissions/me/:collection/:id
```

```json
{ "data": {
  "collection": "cls_applications", "item": "…",
  "read":   { "access": true, "fields": ["applicant_name", "id", "title", "workflow_state"] },
  "update": { "access": true, "fields": ["applicant_name", "title"] },
  "delete": { "access": false },
  "fields": { "title": { "readable": true, "writable": true }, "workflow_state": { "readable": true, "writable": false } },
  "version": "577427"
} }
```

This applies exactly the checks that a write applies, including the row filter. Use it to decide
whether a record's form opens editable or read-only. To keep two people from overwriting each
other:

- Send `If-Match: "<version>"` on `PATCH /api/items/:collection/:id`. A stale version is refused
  with 409 `VERSION_CONFLICT`. Read the record again and show the change.
- Single-item GET and PATCH return an `ETag`.

For a list of records, ask once: `GET /api/permissions/me/:collection?ids=a,b,c` (1 to 100 ids)
answers `{ "data": { "<id>": <rights> } }`, instead of one call per row (which can hit 429).

MCP: `daas_item_rights`, and `daas_update_item` with `if_match`.

## Permission by state, published as one unit

Permission by state is a set of ordinary permission rules: one `read` (and one `update` where a
state is editable) per policy, each filtered on the record's state column. On an Engine project,
publish them as a **managed permission set** so that the rules and the form version change
together or not at all:

```http
POST /api/permissions/sets/form:visit_request/apply
{
  "rules": [
    { "policy": "<officer policy id>", "collection": "fb_submissions", "action": "read",
      "permissions": { "_and": [ { "fb_form_key": { "_eq": "visit_request" } },
                                 { "status": { "_in": ["submitted", "in_review"] } } ] },
      "fields": ["*"], "validation": null, "presets": null },
    { "policy": "<officer policy id>", "collection": "fb_submissions", "action": "update",
      "permissions": { "_and": [ { "fb_form_key": { "_eq": "visit_request" } },
                                 { "status": { "_eq": "in_review" } } ] },
      "fields": ["*"], "validation": null, "presets": null }
  ],
  "item": { "collection": "fb_form_versions", "data": { "form_key": "visit_request", "version": 4, "…": "…" } },
  "dry_run": false
}
```

```json
{ "data": { "set_key": "form:visit_request", "removed": 2, "created": ["…", "…"], "item": { "id": "…" } } }
```

- In one transaction the Engine deletes every rule tagged with the set key, inserts the given
  rules with that tag, and creates `item` (if given) through the normal item create with the
  caller's rights. Any failure rolls all of it back, so never write these rules one by one through
  `/api/permissions`.
- Only a host or tenant administrator may apply a set. The key matches
  `^[a-z0-9][a-z0-9:_.-]{0,127}$`; use `form:<form key>`.
- `dry_run: true` answers the same counts and writes nothing: show it before publishing.
- Rules made through the ordinary `/api/permissions` routes are never touched, and a managed rule
  keeps its tag through transport (Move, Promote). `GET /api/permissions/sets/:set_key` lists the
  set's rules; the Studio shows them read-only with a **Managed** badge.
- The model is permissive: a state that grants nothing gives no access, and there is no deny
  rule. Keep the form key in every filter when several forms share one submission collection.

## Server-side field validation

A collection opts in with `enforce_field_validation: true` on its meta (the Studio's collection
settings switch; off by default, so existing projects are unchanged). Then every item create and
update is checked against each field's `required` and `validation` (`validation_message` is the
text). On an update only the fields the payload sends are checked: `required` fails only when the
field is sent empty, and a clause naming an unsent field passes, so check the whole record on the
client when a rule spans fields. A refusal names every failing field:

```json
400 { "errors": [ { "message": "…", "extensions": {
  "code": "FIELD_VALIDATION_FAILED",
  "fields": [ { "field": "email", "rule": "validation", "message": "Enter a valid email" },
              { "field": "applicant_name", "rule": "required", "message": "…" } ] } } ] }
```

Turn it on for the submission collection, not for `fb_submission_drafts`: a draft is partly
filled on purpose. Show the errors next to their fields with `fieldValidationErrors(err)` from
`@buildpad/utils`.

## End to end: an application review

The following steps build a review flow for community living applications. The reviewer returns
an application with a required remark, and each officer works from an inbox.

1. **Collection.** Create `cls_applications` (`title`, `applicant_name`, `scope_node`, and
   `workflow_state` with the interface `xtr-interface-workflow`) as the "Pre-requisite" section of
   this skill says.
2. **Team.** Create the role "Case Officer" and a policy with read and update on
   `cls_applications`, through ES-8. Give the officers the role at their scope node (the
   `manage-scope` skill).
3. **Calendar (optional).** Create a working calendar:

   ```json
   POST /api/workflow-calendars
   { "key": "sg-office", "name": "Singapore office", "timezone": "Asia/Singapore", "working_days": [1,2,3,4,5],
     "holidays": [{ "date": "2026-12-25", "name": "Christmas Day" }] }
   ```

4. **Definition.** Use the document above with `"versioned": true`, through the MCP tool
   `workflows` or `POST /api/workflows`. Then publish when the draft changes.
5. **Binding.** Bind the definition to `cls_applications` with `"state_field": "workflow_state"`.
6. **Events.** Add an action hook on `workflow.due_soon` and `workflow.overdue` that notifies the
   assignee (or the team when nobody has claimed the application). Do not add a cron job: the
   Engine created **Workflow timers** at step 4.
7. **Inbox screen.** Use the stock inbox, never a hand-built table. Add the routes with
   `npx @buildpad/cli add workflows-routes` (it writes `app/[lang]/(authenticated)/workflow-inbox/`
   and `workflow-inbox/[id]/`, where a row opens the stock instance detail with Claim, Release and
   Assign), or place the component in a page of your own:

```tsx
// app/[lang]/(authenticated)/inbox/page.tsx
'use client';
import { useLocaleRouter } from '@/lib/i18n/navigation';
import { WorkflowInbox } from '@/components/ui/workflow-management';

export default function InboxPage() {
  const router = useLocaleRouter();
  return (
    <WorkflowInbox
      fields={['title', 'applicant_name']}
      fieldLabels={{ title: 'Application', applicant_name: 'Applicant' }}
      showFilters
      enableBulkReassign
      onOpenInstance={(entry) => router.push(`/workflow-inbox/${entry.id}`)}
    />
  );
}
```

   `WorkflowInbox` props:

   | Prop | What it does |
   |---|---|
   | `fields`, `fieldLabels` | Record columns, read with the user's own grant (`item`); headers default to the field name |
   | `showFilters` | State, workflow and collection filters (default off) |
   | `state`, `workflowId`, `collection` | Fixed filters, or the initial values when `showFilters` is on |
   | `enableBulkReassign` | Row selection and a Reassign dialog: the selected rows (one assign each) or "All matching" (the Engine's bulk reassign) |
   | `currentUserId` | Marks "you" in the Assignee column and shows Release. Default: the signed-in user from the `DaaSProvider` session; pass it only to override |
   | `onOpenInstance` | Called when a row is opened; without it rows do not open |

   For a button of your own, use the hooks of `useWorkflowInstances()` from
   `@/lib/buildpad/hooks` instead of `fetch`: `claimInstance(id)`, `releaseInstance(id)`,
   `assignInstance(id, userId | null)` and `reassignInstances(filter, userId | null)` (`filter`:
   `{ assignee, role, scope, state, workflow }`; answers `{ reassigned, unchanged, skipped }`),
   and `fetchInbox(...)` for the list. A 409 on claim means someone else took it first: reload.

8. **Case screen.** Load `GET /api/workflow-instances/:id/commands` and show one button for each
   command. When `remark_required` is true, open a dialog that refuses an empty remark. Then post
   `{ workflowInstanceId, commandName, remark }` to `/api/workflow/transition` and reload the
   commands and the history. Show the history's `remark` column. Open the record's form editable
   or read-only from `GET /api/permissions/me/cls_applications/:id` (the `create-form-builder`
   skill's `access="auto"`).
9. **Verify.**
   - As an officer, claim an application: the inbox row shows you as the assignee.
   - Run `return` without a remark: 400. Run it with one: 200, and the remark is in the history.
   - With `POST /api/workflows/timers/run` (or the MCP tool `daas_run_workflow_timers`) as an
     administrator, check that the hook received `workflow.due_soon` or `workflow.overdue` once:
     a second run must publish nothing. To test one instance without waiting for its due date,
     an administrator calls `POST /api/workflows/timers/advance` with
     `{ "instance": "<id>", "event": "due_soon" | "overdue" | "inactive" }`, which publishes that
     event now.
