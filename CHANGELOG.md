# Changelog

Every release of the skills is a git tag, and every tag has a section here. The GitHub Release of
a tag carries the same section. Install a release with `npx skills add buildpad-ai/skills#<tag>`
(see the [README](README.md#install)).

Versions follow these rules:

- **MAJOR** when what a Supabase project's agent reads changes in any file, when a skill is removed
  or renamed, or when the version of the "Establish the backend first" procedure changes.
- **MINOR** when a skill is added, or when text for Engine projects only changes.
- **PATCH** for anything else, such as a typo.

From `v2.0.0` on, each section has a subsection **Supabase projects** that lists every change to
what a Supabase project's agent reads, with its reason.

## v24.0.0

`buildpad-spec-overview` also explains, in plain words, what every table, column and part of a
project is for. Install it with `npx skills add buildpad-ai/skills#v24.0.0`. It is a MAJOR release,
because existing files that a Supabase project's agent reads change (see **Supabase projects**
below). No skill is added, removed or renamed, and the "Establish the backend first" procedure stays
at version 1.

- **`buildpad-spec-overview`:** it writes two more files next to `.kiro/overview.md`, whose format is
  unchanged:
  - `.kiro/data-model.md`: the tables grouped by what people do, each column with what it holds and
    why it is there, and two to four sample rows for each table.
  - `.kiro/architecture.md`: each part with what it does and which parts it uses, and the main flows
    step by step.

  Sample rows are always made up, never copied from a database, a log, a test fixture or a spec, and
  the value of a column that holds a secret is shown as `(hidden)`. Where no spec says why a column
  exists, the skill writes `Not stated in the specs.` instead of guessing. A rerun keeps the text
  people improved and changes only what the specs changed.
- **`spec-driven-development`:** the design step says that `/buildpad-spec-overview` refreshes all
  three files.

An existing project gets the two files the next time `/buildpad-spec-overview` runs.

### Supabase projects

These files change, each with its reason:

- `buildpad-spec-overview/SKILL.md` (text): the skill also writes `.kiro/data-model.md` and
  `.kiro/architecture.md`; `.kiro/overview.md` is unchanged.
- `buildpad-spec-overview/SKILL.md` (description): the description names the two new documents, so
  that an agent also finds the skill when someone asks what a table, a column or a part of the system
  is for.
- `spec-driven-development/SKILL.md` (text): the design step names the two documents
  `buildpad-spec-overview` now also refreshes.

## v23.0.0

On an Engine project, the application can call server code of its own by name: an endpoint extension
at `POST /api/endpoints/:name`. Install it with `npx skills add buildpad-ai/skills#v23.0.0`. It is a
MAJOR release, because the `description` of `hooks-extensions`, which a Supabase project's agent
reads, changes (see **Supabase projects** below). No skill is added, removed or renamed, and the
"Establish the backend first" procedure stays at version 1.

Endpoint extensions and `updateWhere` need Engine 1.1.0-dev.17 or later. On 1.1.0-dev.17 itself only
the REST API creates an endpoint; the Engine's MCP tool `extensions` and the Studio's form offer it
in later releases, and the skill says how to check.

- **`hooks-extensions`:** a new Engine-only guide, `engine-endpoints`: when an endpoint is the right
  tool, how to create and call one, its answers, errors and limits, public endpoints, and a checkout
  in one transaction. The Engine services reference documents `services.items(c).updateWhere(filter,
  data)`, which writes each matching row under its lock with the filter checked again.
- **`atomic-writes`:** the same transaction can stand in an endpoint extension, without a request
  collection.
- **`create-cron`, `daas-platform`, `add-microapp`:** the Engine runtime table names `updateWhere`,
  and an endpoint extension in place of `/api/ext/*`; the API reference of `daas-platform` lists the
  route.

### Supabase projects

This file changes, with its reason:

- `hooks-extensions/SKILL.md` (description): the description names endpoint extensions, marked as
  Engine projects only, so that an agent finds the skill when it needs its own HTTP endpoint; what a
  Supabase project does is unchanged.

## v22.0.0

On an Engine project, a program that runs with no user (a script, a server job or a worker) calls
the data API with a static token of the kind `data`. Install it with
`npx skills add buildpad-ai/skills#v22.0.0`. It is a MAJOR release, because an existing file that a
Supabase project's agent reads changes (see **Supabase projects** below). No skill is added,
removed or renamed, and the "Establish the backend first" procedure stays at version 1.

Several skills said that the Engine's data API accepts no static token, so an agent whose worker got
401 `TOKEN_INVALID` fell back to signing in with an email and password. A static token has a kind:
`mcp`, the default, is accepted on `/api/mcp` only; `data`, for an account that is not an
administrator, is also accepted on the item, file and folder routes, `GET /api/users/me` and
`POST /api/workflow/transition`.

- **`daas-platform`:** the API reference gains "Static Token (Programs With No User)": the two kinds
  and the routes each works on, how an administrator writes a data token (in the Studio 0.3.10 or
  later, or with `token_kind` `"data"` through the API), and what to check on 401 `TOKEN_INVALID`
  instead of falling back to a password. Engine text only.
- **`worker-messaging`:** a worker reaches the data API with `DAAS_TOKEN`, which the Platform writes
  as a data token; the statement that a worker cannot reach it is removed (ES-14n becomes ES-14m).
  Engine text only.
- **`migrate-to-engine`:** static tokens do not move; a program that used one gets a new data token,
  and code that used an administrator's token needs a signed-in administrator's session.
- **`add-users`:** the notes on `UserDetail` and `TokenInput` name the two kinds.
- **`add-buildpad`:** why `DaaSProvider` never takes a static token: it runs in the browser, and it
  calls routes that accept none. Engine text only.

### Supabase projects

This file changes, with its reason:

- `add-users/SKILL.md` (text): two Engine-project notes in shared text, on `UserDetail` and
  `TokenInput`, say that a static token has a kind (`mcp` or `data`) in place of saying it is an MCP
  credential only; what a Supabase project does is unchanged.

## v21.2.0

On an Engine project, `services.mail` takes the full set of mail options. Install it with
`npx skills add buildpad-ai/skills#v21.2.0`. It is a MINOR release: only text for Engine projects
changes. No skill is added, removed or renamed, and the "Establish the backend first" procedure
stays at version 1. There is no release v21.1.0: its changes are in this one.

- **`hooks-extensions`:** the Engine services reference documents `from`, `cc`, `bcc`, `headers`
  and `attachments` (with `cid` for inline images; `path` and `href` refused; 10 MiB in all). They
  need Engine 1.1.0-dev.6.6 or later. An older Engine silently drops them, and so do the SG Enable
  development builds 1.1.0-dev.7 to 1.1.0-dev.15, which do not have them.
- **`migrate-to-engine`:** such mail moves as it is; the signed-URL workaround for `cid:` images is
  only for an older Engine.
- **`create-cron`, `daas-platform`, `add-microapp`:** the Engine runtime table names the new options.
- **`create-workflow`:** the overdue example calls `services.mail().send`.

### Supabase projects

Nothing a Supabase project's agent reads changes: every changed text is for Engine projects only.

## v21.0.0

On an Engine project, the SG Enable gap fixes: the stock workflow inbox and its hooks, a protected
state column, the form builder's server-side opt-ins, form-bound API integration groups, and stock
components for history, export and configuration transfer. Install it with
`npx skills add buildpad-ai/skills#v21.0.0`. The Engine side is in ledger entries 278 to 286 and
296 to 305. It is a MAJOR release, because an existing file that a Supabase project's agent reads
changes (see **Supabase projects** below). No skill is added, removed or renamed, and the
"Establish the backend first" procedure stays at version 1.

- **`create-workflow`:** the application-review example uses the stock `WorkflowInbox` (`fields`,
  `fieldLabels`, `showFilters`, `enableBulkReassign`, `currentUserId` from the session) and the
  `workflows-routes` inbox pages instead of a hand-built table, and names the
  `useWorkflowInstances()` hooks `claimInstance`, `releaseInstance`, `assignInstance` and
  `reassignInstances`. A binding's `state_field` makes the Engine the column's only writer (403
  `WORKFLOW_STATE_FIELD_PROTECTED` for a non-administrator's PATCH; the create answer carries the
  initial state). Also `?include_unavailable=true` on the commands list, `definition_version` in
  `workflow.transition`, the timer test hook `POST /api/workflows/timers/advance`, and the batch
  rights read `GET /api/permissions/me/:collection?ids=`. Engine text only.
- **`create-form-builder`:** on an Engine project, the server-side opt-ins
  (`enforce_field_validation`, `file_limits`, `file_access: "record"`) and the files junction
  options; API integration groups send the form key (403 `FORM_ACTION_NOT_ON_FORM`, `$error` with a
  field); the stock `revision-history`, `export-button` and `config-transfer` components; the
  `audit:read` key for history and audit reads; and the project-level `/api/config-transfer`
  routes, where the `config:transfer` key publishes and reads and only the project administrator
  imports, dry-runs and applies. `ConfigTransferPanel` resolves a dry run's `local_object`
  conflicts (adopt the existing object or create a new one) through the Engine's
  `POST /api/config-transfer/id-map` (ledger 305), and `audit:read` also reads the
  `daas_config_transfer` activity entries. For both kinds of project, the form elements gain the
  email and phone format checks, file limits and the standard submission collection;
  `StatePermissionsEditor` cells take a records scope (`all`, `own`, `team`); and publishing a
  form version writes the builder's file limits onto the field's own options.
- **`hooks-extensions`:** `POST /api/utils/export/:collection` writes an `export` activity entry
  and its file is readable only by its requester and administrators. Engine text only.
- **`daas-platform`:** the API reference lists the config-transfer routes (the Id_Map adoption
  route included), the `audit:read` key and its `daas_config_transfer` reads, and the
  `managed_set` that `GET /api/permissions` answers on a managed set's rules (ledger 304).
  Engine text only.

### Supabase projects

This file changes, with its reason:

- `create-form-builder/SKILL.md` (text): the Versions, Drafts, Print View and Permission by State
  section adds the email and phone format checks on form elements, file limits and the standard
  submission collection, from the `@buildpad/ui-forms` release that exports them. It also says
  that a permission-by-state cell takes a records scope (`all`, `own`, `team`) and that publishing
  a form version writes the builder's file limits onto the file field's options, as that release
  does.

## v20.2.0

On an Engine project, a hook can ask what OTHER users hold, and who holds a module key at a node.
Install it with `npx skills add buildpad-ai/skills#v20.2.0`. It is a MINOR release: only text for
Engine projects changes. No skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

- **`hooks-extensions`:** documents `services.rights.userKeys(userId, resourceUri?)` and
  `services.rights.holders(moduleKey, resourceUri?, { limit })` (Engine ledger entry 307,
  `hook-user-rights`): another user's effective policies and module keys, and the active users who
  hold a key at a node, resolved like `context.accountability` with root and ancestor grants. Covers
  the scope rule (the hook's tenant; the node, its ancestors or beneath it, not a sibling branch), the
  bounds (limit 100, max 500; refused over 1000 candidates) and a BD/SA notification example. Says
  again not to read `daas_user_roles` / `daas_access` / `daas_policies` from a hook.
- **`grant-module-access`:** points a hook that must find other key holders to `services.rights`.

## v20.1.0

On an Engine project, a hook can check the caller's rights without reading the access tables. Install
it with `npx skills add buildpad-ai/skills#v20.1.0`. It is a MINOR release: only text for Engine
projects changes. No skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

- **`hooks-extensions`:** documents `context.accountability.policies` and `context.accountability.moduleKeys`
  (Engine after 1.1.0-dev.6.3, ledger entry 290): the caller's effective policy ids and module access keys
  at `context.resourceUri`, root grants included. A hook guards with
  `admin || moduleKeys.includes(key)` instead of reading `daas_access` / `daas_role_policies`, whose
  scoped reads cannot see root grants (`daas_role_policies` is a transitional view to be dropped).
  Also says that `context.resourceUri` is filled on writes to an unscoped collection made with
  `X-Resource-Uri` (Engine 1.1.0-dev.6.3, entry 277).
- **`grant-module-access`:** points a hook to `context.accountability.moduleKeys` in place of
  `/api/permissions/me`.

## v20.0.0

On an Engine project, workflows gain published versions, required remarks, teams with an inbox,
timers and per-record rights, and the form builder gains versions, drafts, a print view and
permission by workflow state. Install it with `npx skills add buildpad-ai/skills#v20.0.0`. The
workflow features are in Engine ledger entries 262 to 265. It is a MAJOR release, because an
existing file that a Supabase project's agent reads changes (see **Supabase projects** below). No
skill is added, removed or renamed, and the "Establish the backend first" procedure stays at
version 1.

- **`create-form-builder`:** a new section, "Versions, Drafts, Print View and Permission by State",
  for both kinds of project. Each feature is opt-in and needs a `@buildpad/ui-forms` release that
  exports `FormVersionsPanel`, `FormPrintView` and `StatePermissionsEditor`. It covers the
  collections `fb_form_versions` (with a unique index on `form_key`, `version`) and
  `fb_submission_drafts`, publishing, rendering a version, the read-only and print views, permission
  by workflow state, `access="auto"` and the new form elements. On an Engine project
  `resolveItemRights` reads `GET /api/permissions/me/:collection/:id`, and `If-Match` refuses a
  stale save with 409 `VERSION_CONFLICT`.
- **`create-workflow`:** a new reference for Engine projects, `engine-workflow-operations`:
  published versions, commands that require a remark, the commands the user may run now, the state
  field written in the transition's transaction (`state_field`), an owning team for each state with
  claim, release, assign and an inbox, timers with their events and working calendars, and the
  user's rights on one record, with an end-to-end application-review example.
- **`add-workflows`:** the inbox and case-action screens, and how a versioned definition is
  published. Engine text only.
- **`add-cron`, `create-cron`:** the system-managed **Workflow timers** job, which the Engine creates
  and which cannot be edited, deactivated or deleted (409). Never write a cron job that scans
  instances for due dates. Engine text only.
- **`add-mcp-server`:** the Engine routes for case-work tools in the application's own MCP server,
  called with the user's own token. Engine text only.
- **`daas-platform`:** the API and MCP tool references list the new routes and tools. Engine text
  only.

### Supabase projects

This file changes, with its reason:

- `create-form-builder/SKILL.md` (text): a new section, Versions, Drafts, Print View and Permission
  by State: publishing form versions, drafts, the read-only and print views, permission by workflow
  state, edit by rights and the form elements, from the `@buildpad/ui-forms` release that exports
  them.

## v19.0.0

Generated apps learn the new xAnalytics connector (provider key `xanalytics`): web analytics added
with one tracking script. Install it with `npx skills add buildpad-ai/skills#v19.0.0`. It is a MAJOR
release, because what a Supabase project's agent reads changes (see **Supabase projects** below).
No skill is added, removed or renamed, and the "Establish the backend first" procedure stays at
version 1.

- **`create-service`:** new reference `references/xanalytics.instructions.md`: the env vars
  `XANALYTICS_KEY` (the public site id) and `XANALYTICS_BASE_URL`, pushed to Amplify like other
  connectors; one `next/script` tag in the root layout and no backend code; what is tracked
  automatically; custom events with `xa.track` and signed-in users with `xa.identify`; the cookies
  and data kept, consent, and the CSP hosts; local (`localhost`) hits are dropped; the data is read
  on the xAnalytics dashboard, not inside the app.
- **`daas-platform`:** the third-party integrations row names xAnalytics as another client-side
  script provider like Chisel, and the clarifying-question rule names it for "analytics".

### Supabase projects

- `create-service/references/xanalytics.instructions.md` is new: projects can connect xAnalytics.
- `daas-platform/SKILL.md`: the third-party integrations row and the clarifying-question rule name
  xAnalytics, so the agent adds its script instead of asking what "analytics" means.

## v18.1.0

On an Engine project, the application's server acts as a person who is not signed in with
`X-Act-As` or the token exchange, instead of making a session for them. Install it with
`npx skills add buildpad-ai/skills#v18.1.0`. It is a MINOR release: every changed text is for Engine
projects only, no skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

Apps moved from Supabase made a session for a person on the server from their id (`generateLink`
then `verifyOtp`) for MCP connectors, for replies from other applications written as the person, and
for jobs. The Engine makes no session for a person who did not sign in. A service account holding
the capability `act_as_access`, granted by an administrator, sends `X-Act-As: <user id>` on its data
calls, or exchanges its session for a short-lived token of the person (`POST /auth/v1/token` with
the token-exchange grant, 15 minutes by default, no refresh token).

- **`daas-platform`:** the API reference gains "Acting as a person from the application's server
  (`X-Act-As` and the token exchange)": the administrator's setup (a policy with
  `act_as_access: true` and no permission rows, granted to a service account), both forms of
  request and their answers, every error code (`token_exchange_forbidden`,
  `token_exchange_mfa_required`, `TOKEN_EXCHANGE_CHAIN`, `TOKEN_EXCHANGE_ROUTE` and others), the
  allow-list of routes an exchanged token reaches (the `X-Act-As` data routes, `GET /auth/v1/user`,
  `/api/users/me`, `/api/permissions/me` and `/api/fields/:collection`), a Node.js server example,
  and the per-project refresh-token lifetime (`PATCH /api/settings` with `auth_refresh_token_ttl`).
  `SKILL.md` points to it.
- **`migrate-to-engine`:** checklist step 4 and the App code reference replace a session made on the
  server from a person's id with `X-Act-As` or the token exchange; the verification step also
  searches for `generateLink` and `verifyOtp`.
- **`add-mcp-server`:** where the Engine serves it, the connector's tokens carry only the person's
  user id, and the MCP route exchanges it for a short-lived token on each request (or sends
  `X-Act-As`), so no long-lived token of the person is stored; on `unsupported_grant_type` keep the
  sign-in-again flow.
- **`add-external-oauth`**, **`authentication-proxy`:** never keep a person's session on the server
  for later; server work as a person uses a service account holding `act_as_access`.

### Supabase projects

Nothing a Supabase project's agent reads changes: every changed text is for Engine projects only.

## v18.0.0

Apps read every role a user holds from `/api/users/me`, not from `/api/roles/me`. Install it with
`npx skills add buildpad-ai/skills#v18.0.0`. It is a MAJOR release, because existing files that a
Supabase project's agent reads change (see **Supabase projects** below). No skill is added, removed
or renamed, and the "Establish the backend first" procedure stays at version 1.

`GET /api/roles/me` returns one role object, the user's primary role (the assignment with the lowest
`sort`), a shape kept for Directus compatibility. An app that read it as the user's roles showed
"No role assigned" to a user who held User, Staff and Director.

- **`create-rbac`:** a new section, "Reading the Current User's Roles in App Code": read every role
  from the `roles` array of `GET /api/users/me` (each `role_id` expanded to `id`, `name` and `icon`),
  or use `GET /api/permissions/me`, which merges every role's policies. Never use `/api/roles/me` to
  learn which roles a user has: a check built on it passes or fails when an administrator reorders
  the roles. With a right and a wrong example.
- **`daas-platform`:** in the API reference, `/api/users/me` carries all the user's roles in `roles`,
  and `/api/roles/me` is listed as the primary role only.
- **Repository check:** R7 also compares each converted folder's Supabase view with the latest
  release tag. A file whose view changed since that release needs a change-file entry of the right
  kind (`new-file`, `description`, or `text`/`removed-link`) marked `unreleased` or a later tag; an
  entry from an earlier release no longer covers a new change. Without a reachable tag only the
  `v1.0.0` comparison runs.

### Supabase projects

These files change, each with its reason:

- `create-rbac/SKILL.md` (text): a new section, Reading the Current User's Roles in App Code: read
  every role from `/api/users/me`, never from `/api/roles/me`, which returns only the primary role.
- `daas-platform/references/daas-api.instructions.md` (text): the endpoint tables say
  `/api/users/me` carries all of the user's roles and list `/api/roles/me` as the primary role only,
  so an app no longer reads one role as all of them.

## v17.0.0

On an Engine project, `add-external-oauth` signs in with any OpenID Connect provider that a tenant
administrator registers on the Engine, not only XAppHub. Install it with
`npx skills add buildpad-ai/skills#v17.0.0`. Engine 0.1.0-dev.41 accepts ID tokens from tenant
sign-in providers (Engine ledger entry 231). It is a MAJOR release, because the skill's
`description`, which a Supabase project's agent reads, changes (see **Supabase projects** below). No
skill is added, removed or renamed, and the "Establish the backend first" procedure stays at
version 1.

- **`add-external-oauth`:** the Engine part is now "XAppHub or a tenant sign-in provider", and no
  longer stops for a provider other than XAppHub. A new section, "Other providers: a tenant sign-in
  provider", covers Microsoft Entra ID, Google, Amazon Cognito (also when it federates IAM Identity
  Center), Okta, Auth0 and any OIDC provider that signs with an RSA key: how to check the Engine
  (`GET /api/auth/providers/public`), the claims the Engine reads (`email` is required;
  `preferred_username`, `upn` and `name` are never read), registering the application at the
  provider with each provider's issuer, registering the provider on the Engine as a tenant
  administrator (`POST /api/auth/providers` with `name`, `kind`, `issuer`, `client_id`,
  `allowed_email_domains`, `trust_email`, `default_role`, then `/test`), and the one constant to
  change in the installed files (`MY_APPS_PROVIDER` in `lib/oauth/engine.ts`), with how to offer
  XAppHub and another provider together. It also says what to tell the developer and which causes
  give `sign_in_refused`. In the mode `customer-tenants` the section does not apply.

### Supabase projects

This file changes, with its reason:

- `add-external-oauth/SKILL.md` (description): the description says that on an Engine project the
  skill signs in with XAppHub or with another OIDC provider that a tenant administrator registers on
  the Engine, instead of saying that other providers stop. The Supabase steps are unchanged.

## v16.0.0

One skill is added, `buildpad-spec-overview`. Install it with
`npx skills add buildpad-ai/skills#v16.0.0`. It is a MAJOR release, because an existing file that a
Supabase project's agent reads changes (see **Supabase projects** below). No skill is removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

- **New skill `buildpad-spec-overview`:** writes or refreshes `.kiro/overview.md`, one overview
  aggregated from every spec in `.kiro/specs/`: milestones in build order, one architecture
  flowchart, one merged data model and 3–8 key decisions, in a strict format a platform page
  parses. True for both kinds of project; no backend-specific step.
- **`spec-driven-development`:** the workflow list says to run `/buildpad-spec-overview` after a
  design to refresh `.kiro/overview.md`.

### Supabase projects

This file is new:

- `buildpad-spec-overview/SKILL.md` (new-file): aggregates every spec in `.kiro/specs/` into one
  `.kiro/overview.md` (milestones, architecture, data model, key decisions).

This file changes, with its reason:

- `spec-driven-development/SKILL.md` (text): the workflow list says to run `buildpad-spec-overview`
  after a design to refresh `.kiro/overview.md`.

## v15.0.0

Specs get a stable number. Install it with `npx skills add buildpad-ai/skills#v15.0.0`. A new
`spec.json` carries `sequence`, an integer one above the highest existing one, and specs are listed
by it as `#N`. It is a MAJOR release, because existing files that a Supabase project's agent reads
change (see **Supabase projects** below). No skill is added, removed or renamed, and the "Establish
the backend first" procedure stays at version 1.

The four folders below leave the plan `UC` (unchanged since `v1.0.0`) for `RW`, with their
converted files and change files, so the repository check holds them to every rule from now on.

- **`buildpad-spec-init`:** `{{SEQUENCE}}` is the highest `sequence` among existing
  `.kiro/specs/*/spec.json` plus 1 (or 1 if none has one), written as an integer; existing specs are
  never renumbered. A new section, "Numbering Existing Specs", gives a one-time Node snippet that
  numbers a project's existing specs in `created_at` order (ties by folder name), adds only
  `sequence` after `feature_name`, and refuses to run when any spec already has one. The `spec.json`
  template gains `"sequence": {{SEQUENCE}}`.
- **`buildpad-spec-quick`:** fills `{{SEQUENCE}}` the same way.
- **`buildpad-spec-batch`:** assigns each feature its `sequence` in roadmap order before the first
  wave, because parallel subagents would pick the same number, and passes it to each subagent.
- **`buildpad-spec-status`:** shows a spec's `sequence` as `#N` next to its name, and lists all specs
  by `sequence` ascending (for example `#12 user-profile`); specs without one come last, by folder
  name.

### Supabase projects

These files change, each with its reason:

- `buildpad-spec-init/SKILL.md` (text): a new `spec.json` gets a `sequence` one above the highest
  existing one, and a one-time snippet numbers existing specs in `created_at` order.
- `buildpad-spec-init/settings-templates/specs/init.json` (text): the `spec.json` template gains the
  member `sequence` (`{{SEQUENCE}}`).
- `buildpad-spec-quick/SKILL.md` (text): a new `spec.json` gets a `sequence` one above the highest
  existing one.
- `buildpad-spec-batch/SKILL.md` (text): each feature gets its `spec.json` `sequence` before the
  waves start, so parallel subagents never pick the same number.
- `buildpad-spec-status/SKILL.md` (text): specs are listed in `sequence` order and shown as `#N`.

## v14.0.0

Collections made with `create-collection` now appear in the app's sidebar. Install it with
`npx skills add buildpad-ai/skills#v14.0.0`. It is a MAJOR release, because an existing file that a
Supabase project's agent reads changes (see **Supabase projects** below). No skill is added,
removed or renamed, and the "Establish the backend first" procedure stays at version 1.

- **`create-collection`:** a new mandatory step adds each created collection to `NAV_ITEMS` in
  `components/layout/navigation.ts` (`href` `/content/<collection>` without the locale prefix,
  above the `buildpad:nav-insert` marker, never twice for the same `href`), because
  `add content-routes` adds no sidebar entry and collections never appeared in the navigation
  (BP-E6380E). A verification step opens `/<lang>/content/<collection>` signed in. On Engine
  projects it explains 401 "No token provided" from content pages outside
  `app/[lang]/(authenticated)/`: update content-routes with the latest CLI, or move the pages
  under `(authenticated)/content/` and update their paths in `buildpad.json`.
- **`debugging-and-error-recovery`:** the Engine triage tree gains that 401 "No token provided"
  entry.

### Supabase projects

This file changes, with its reason:

- `create-collection/SKILL.md` (text): a mandatory step adds each created collection to `NAV_ITEMS`
  in `components/layout/navigation.ts` (`href` `/content/<collection>` without the locale prefix,
  never twice for the same `href`), with a check that the list loads at
  `/<lang>/content/<collection>` and shows in the sidebar, because `add content-routes` adds no
  sidebar entry (BP-E6380E).

## v13.0.0

Pigeon, the Buildpad Communication Gateway, comes to the skills with four new skills and a connector
guide, and the feedback connector is called Chisel. Install it with
`npx skills add buildpad-ai/skills#v13.0.0`. It is a MAJOR release, because files that a Supabase
project's agent reads change (see **Supabase projects** below). No skill is removed or renamed, and
the "Establish the backend first" procedure stays at version 1.

- **Pigeon (the `communication` connector):** four new skills, taken whole from `@xtremax/pigeon`
  0.12.2, whose repository stays their source. They hold for both kinds of project.
  - `integrate-with-pigeon`: the starting point. It works out which of three integration levels an
    app needs (a bell only; the app's own notifications kept and sent to Pigeon; threads people read
    and answer from Cockpit) and runs the matching skills in order.
  - `add-pigeon-notifications`: a notification bell, panel, list and on/off preference from the
    package, sending from server code, and consent.
  - `migrate-notifications-to-pigeon`: moves an app that already has its own notifications onto
    Pigeon without its people seeing a change. It keeps the app's bell, page, old notifications and
    links, and keeps read state the same in both.
  - `add-cockpit-threads`: people read and answer an app's threads from Cockpit (replies, mentions,
    reactions, files, mark as done), through a thread detail sent with each notification and
    Pigeon's signed thread requests.
- **`create-service`:** a new connector guide, `references/communication.instructions.md`, for
  sending email, WhatsApp and in-app notifications with `@xtremax/pigeon` and receiving Pigeon's
  signed events.
- **`add-notifications`:** a new section before the steps, "A project connected to Pigeon", sends a
  project whose `communication` connector is connected to `add-pigeon-notifications`, or to
  `migrate-notifications-to-pigeon` when it already has its own notifications.
- **Chisel:** the feedback connector's card on the Buildpad platform reads "Chisel" (it read "Get
  Feedback"). `create-service`'s `get-feedback` and `xbot` guides and `daas-platform` name it so,
  and the `get-feedback` guide says a user who says "Get Feedback" means this connector. The
  provider key `get-feedback`, the file name and the `GET_FEEDBACK_*` variables are unchanged.

`@xtremax/pigeon` 0.12.2 is not on npm yet. The published 0.12.1 differs only in calling the
connector's card "Communication".

### Supabase projects

These files change, each with its reason:

- `add-notifications/SKILL.md` (text): a new section, "A project connected to Pigeon", sends a
  project whose `communication` connector is connected to `add-pigeon-notifications`, or to
  `migrate-notifications-to-pigeon`, instead of building this module.
- `daas-platform/SKILL.md` (text): the third-party integrations row names the feedback widget's
  connector Chisel, as its card now reads.
- `create-service/references/get-feedback.instructions.md` (text): the product is named Chisel
  throughout, and the identity check says the card was renamed from "Get Feedback". The provider
  key, file name and variable names are unchanged.
- `create-service/references/xbot.instructions.md` (text): the feedback connector is named Chisel.

These files are new:

- `create-service/references/communication.instructions.md` (new-file)
- `integrate-with-pigeon/SKILL.md` (new-file)
- `integrate-with-pigeon/data-model/level-1.spec.json` (new-file)
- `integrate-with-pigeon/data-model/level-2.spec.json` (new-file)
- `integrate-with-pigeon/data-model/level-3.spec.json` (new-file)
- `integrate-with-pigeon/references/data-model.instructions.md` (new-file)
- `add-pigeon-notifications/SKILL.md` (new-file)
- `add-pigeon-notifications/references/consent.instructions.md` (new-file)
- `add-pigeon-notifications/references/inbox-contract.instructions.md` (new-file)
- `add-pigeon-notifications/references/thread-requests.instructions.md` (new-file)
- `migrate-notifications-to-pigeon/SKILL.md` (new-file)
- `migrate-notifications-to-pigeon/references/backend-scripts.instructions.md` (new-file)
- `migrate-notifications-to-pigeon/references/combined-list.instructions.md` (new-file)
- `migrate-notifications-to-pigeon/references/read-sync.instructions.md` (new-file)
- `migrate-notifications-to-pigeon/references/rollout.instructions.md` (new-file)
- `migrate-notifications-to-pigeon/references/sending.instructions.md` (new-file)
- `migrate-notifications-to-pigeon/references/worked-example.instructions.md` (new-file)
- `add-cockpit-threads/SKILL.md` (new-file)
- `add-cockpit-threads/references/adapter.instructions.md` (new-file)
- `add-cockpit-threads/references/go-live.instructions.md` (new-file)
- `add-cockpit-threads/references/pictures-and-files.instructions.md` (new-file)
- `add-cockpit-threads/references/thread-detail.instructions.md` (new-file)
- `add-cockpit-threads/references/worked-examples.instructions.md` (new-file)
- `add-cockpit-threads/scripts/send-thread-request.mjs` (new-file)

## v12.0.0

The skills catch up with the Buildpad UI library and CLI 3.11.0. Install it with
`npx skills add buildpad-ai/skills#v12.0.0`. It is a MAJOR release, because files that a Supabase
project's agent reads change (see **Supabase projects** below): the CLI facts they correct hold for
both kinds of project. No skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

- **Locale-prefixed pages (CLI 2.3 and later):** every page and layout the CLI scaffolds is under
  `app/[lang]/`: the root layout `app/[lang]/layout.tsx`, the authenticated group
  `app/[lang]/(authenticated)/`, the login page `app/[lang]/login/page.tsx`, the scope picker
  `app/[lang]/select-scope/page.tsx` and the content module `app/[lang]/content/`. `create-collection`,
  `create-project`, `daas-platform`, `buildpad-reference`, `add-files`, `add-users`,
  `create-form-builder`, `add-microapp`, `add-microfrontend`, `add-microfrontend-zones`,
  `manage-scope` and `create-service` said `app/content/[name]/`, `app/(authenticated)/` or
  `app/layout.tsx`. An app scaffolded before 2.3 is moved with `npx @buildpad/cli@latest migrate
  i18n` (`add-i18n`).
- **`create-collection`:** a collection gets no pages of its own: the CLI's content module
  (`add content-routes`) serves every collection at `app/[lang]/content/[collection]/` and
  `[collection]/[id]/`; a custom view goes under `app/[lang]/(authenticated)/`. The list sample uses
  `useLocaleRouter`, and `CollectionList`'s `limit` default is 10.
- **`create-rbac`:** a missing or failed `/api/permissions/me` no longer means full UI access. From
  Buildpad UI 3.4.0 `CollectionList` and `CollectionForm` show "Your permissions could not be
  loaded, …" with **Retry** and keep create, edit, delete and archive off, for an administrator
  too, until a load succeeds. Non-CRUD actions are gated with `hasModuleAccess` (fails closed), not
  `canPerform` or `isAdmin`. `CollectionForm` does not evaluate a rule's item filter: the backend
  refuses the save. The Supabase route sample now matches the CLI's (`getDaasUrl`,
  `/api/permissions/me`).
- **`create-workflow` and the workflow button:** with Buildpad UI 3.1.0 and later `CollectionForm`
  renders the `workflow_state` field as the workflow button, so a page with that form gets no second
  `WorkflowButton`; a standalone button is for pages without a form, or beside a form that excludes
  the state field for approvers without `update`. The button has no confirmation dialog, offers a
  gated command to an administrator and to holders of one of its `policies` (`daas_policies` ids,
  from `GET /api/policies/me`) or `module_access_keys`, ignores the field's `readonly`, and needs no
  proxy route where `DaaSProvider` has a DaaS URL; on an Engine project the CLI's catch-all
  `app/api/[...path]` forwards `/api/workflow/transition` and `/api/policies/me`. From DaaS 0.1.99
  an administrator passes every gate. `grant-module-access`, `add-workflows`, `add-buildpad`,
  `create-api-route` and `create-collection` follow.
- **`add-microapp`, Engine text:** Buildpad components call the app's own `/api` routes with an
  empty `DaaSProvider` URL (the CLI's wrapper since 3.5.2), because the Engine refuses credentialed
  cross-origin requests from the browser.
- **`create-workflow`, DaaS 0.1.99:** the 0.1.98 notes are marked as such. From DaaS 0.1.99 the items
  API drops a non-administrator's `workflow_state` and `workflow_instance`, so the filter-extension
  guard is needed on 0.1.98 and earlier only; a filter hook that throws while the state is written
  refuses the transition (the instance is put back); a request without `X-Resource-Uri` updates the
  item on a scoped collection; any other failed state write is returned as `warning`.
- **`manage-scope`:** the scope picker and the scope error samples navigate with the CLI's
  `useLocaleRouter`. A picker that reads `useDaaSContext` goes in
  `app/[lang]/(authenticated)/select-scope/page.tsx`, where its provider is mounted (the CLI 3.11
  `scope-routes` module writes it outside that group). The missing-scope redirect moves from the root
  layout, where `redirect('/select-scope')` would loop on the picker itself, to the CLI's middleware.
- **`add-microapp`:** the hand-rolled `DaaSProvider` sample is a client `DaaSProviderWrapper` and a
  route-group `app/[lang]/(authenticated)/layout.tsx` without `<html>` or `<body>`, as CLI 3.11
  scaffolds them, not a `RootLayout`.
- **README:** the install section names the agents with `--skill '*' -a <agent>` instead of `--all`,
  which installs every skill to every agent the skills CLI supports (more than 70), and says that
  only the interactive picker detects your agents.
- **`add-external-oauth` and `add-multitenancy`, Engine text:** in the mode `customer-tenants` the
  CLI (3.9.0 and later) installs `external-oauth-engine-customers`, with `lib/oauth/tenant.ts` and
  the app-owned `lib/customer-hosts.ts` (which reads `BUILDPAD_CUSTOMER_HOSTS` from 3.10.0);
  `upgrade` does not switch modules. XAppHub sign-in at customers itself was already covered by
  TS-N3m and TS-X1 (v10.4.0).
- **`worker-http`:** `x-buildpad-auth` takes `user`, `key` or `public`, as the Platform and the
  worker starter read it; a webhook route is `public`, verifies the provider's signature, and needs
  `WORKER_AUTH_PUBLIC`. The variable table lists `WORKER_AUTH_USER`, `WORKER_AUTH_KEY` and
  `WORKER_AUTH_PUBLIC`, and the skill points to the starter's `src/http.ts` and `addRoute()`.

### Supabase projects

These files change, each with its reason:

- `add-buildpad/references/buildpad.instructions.md` (text): The Workflow Button section says
  `CollectionForm` renders the `workflow_state` field as the button itself, that the button needs no
  `WorkflowProvider` and has no confirmation dialog, and drops the `canCompare` prop, which Buildpad
  UI 3.11 does not have.
- `add-files/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/` since
  CLI 2.3: the authenticated route group is `app/[lang]/(authenticated)/`.
- `add-microapp/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/` since
  CLI 2.3: the provider layout is `app/[lang]/(authenticated)/layout.tsx` and the root layout
  `app/[lang]/layout.tsx`. The hand-rolled provider sample follows the CLI 3.11 structure: a client
  `DaaSProviderWrapper` and a route-group `app/[lang]/(authenticated)/layout.tsx` without `<html>` or
  `<body>`, in place of a `RootLayout`.
- `add-microfrontend-zones/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under
  `app/[lang]/` since CLI 2.3: the CLI-owned file table, the `basePath` rule (a page serves
  `{{prefix}}/<lang>/…`, and the CLI's locale redirect leaves out `basePath`) and both file trees.
- `add-microfrontend-zones/references/pinned-edits.instructions.md` (text): Every page the Buildpad
  CLI scaffolds is under `app/[lang]/` since CLI 2.3: Z-P1 edits `app/[lang]/login/page.tsx`.
- `add-microfrontend/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/`
  since CLI 2.3: the CLI-owned file table (P1, E1), the host page paths, the module install note and
  the file tree name `app/[lang]/…`.
- `add-microfrontend/assets/microapp/LoginBridge.tsx` (text): Every page the Buildpad CLI scaffolds
  is under `app/[lang]/` since CLI 2.3: the comment names `app/[lang]/login/page.tsx`.
- `add-microfrontend/assets/tests/auth.setup.ts` (text): Every page the Buildpad CLI scaffolds is
  under `app/[lang]/` since CLI 2.3: the comment names `app/[lang]/login/page.tsx`.
- `add-microfrontend/references/auth-bridge.instructions.md` (text): Every page the Buildpad CLI
  scaffolds is under `app/[lang]/` since CLI 2.3: pinned edits P1 and E1 and the wrapper rule name
  `app/[lang]/login/page.tsx` and `app/[lang]/(authenticated)/layout.tsx`.
- `add-microfrontend/references/troubleshooting.instructions.md` (text): Every page the Buildpad CLI
  scaffolds is under `app/[lang]/` since CLI 2.3: the P1 and E1 checks name the `app/[lang]/` files.
- `add-users/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/` since
  CLI 2.3: the authenticated route group is `app/[lang]/(authenticated)/`.
- `add-workflows/SKILL.md` (text): The `WorkflowButton` note says `CollectionForm` renders the
  button for `workflow_state`, and no longer says the button needs a transition proxy route (that
  was Buildpad UI 3.0.0).
- `buildpad-reference/references/react-components.instructions.md` (text): The content module
  pattern uses the paths `add content-routes` writes (`app/[lang]/content/…`), `useLocaleRouter` and
  `stripLocale` as the CLI templates do, and says what the list shows when `/api/permissions/me`
  fails.
- `create-api-route/references/api-routes.instructions.md` (text): The workflow transition route is
  needed only in an app whose `DaaSProvider` has no DaaS URL: from Buildpad UI 3.1.0
  `WorkflowButton` posts to the DaaS URL itself.
- `create-collection/SKILL.md` (text): Content pages are the CLI's generic
  `app/[lang]/content/[collection]/` pages (no page per collection), the list sample uses
  `useLocaleRouter`, `CollectionList`'s `limit` default is 10, and the workflow next step says
  `CollectionForm` renders the workflow button.
- `create-collection/references/standard-fields.instructions.md` (text): The workflow next step says
  `CollectionForm` renders `workflow_state` as the workflow button, instead of telling the agent to
  add `WorkflowButton`.
- `create-form-builder/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under
  `app/[lang]/` since CLI 2.3: the authenticated route group is `app/[lang]/(authenticated)/`.
- `create-project/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/`
  since CLI 2.3: the authenticated layout is `app/[lang]/(authenticated)/layout.tsx` and the root
  layout `app/[lang]/layout.tsx`; an older app is moved with `migrate i18n`.
- `create-project/references/project-creation.instructions.md` (text): Every page the Buildpad CLI
  scaffolds is under `app/[lang]/` since CLI 2.3: bootstrap writes `app/[lang]/layout.tsx` and
  `app/[lang]/(authenticated)/page.tsx`, and pages go under `app/[lang]/`.
- `create-rbac/SKILL.md` (text): A missing or failed `/api/permissions/me` turns writes off with
  "Your permissions could not be loaded" and Retry (Buildpad UI 3.4.0 and later), not full access;
  the route sample matches the CLI's (`getDaasUrl`, `/api/permissions/me`); `hasModuleAccess` gates
  non-CRUD actions, not `canPerform`; `CollectionForm` does not evaluate a rule's item filter.
- `create-service/references/get-feedback.instructions.md` (text): Every page the Buildpad CLI
  scaffolds is under `app/[lang]/` since CLI 2.3: the root layout of a Buildpad app is
  `app/[lang]/layout.tsx`.
- `create-workflow/SKILL.md` (text): Step 5 follows Buildpad UI 3.11: `CollectionForm` renders
  `workflow_state` as the button, so no second `WorkflowButton` on that page; no confirmation
  dialog; the button offers policy- and key-gated commands to their holders and to administrators;
  no proxy route with a DaaS URL. From DaaS 0.1.99 an administrator passes every gate. "Protect the
  State Field from Direct Writes": from DaaS 0.1.99 the items API drops a non-administrator's
  `workflow_state` and `workflow_instance`, so the filter-extension guard is for 0.1.98 and earlier,
  and from 0.1.99 a filter hook that throws while the state is written refuses the transition.
- `create-workflow/references/workflow-components.instructions.md` (text): The `WorkflowButton`
  props and features follow Buildpad UI 3.11 (the form renders it for `workflow_state`, gated
  commands filtered, no confirmation dialog, the server's reason on a refusal).
- `create-workflow/references/workflow-schema.instructions.md` (text): The "Transitions Don't
  Execute" causes follow Buildpad UI 3.1.0 and later: a read-only state field no longer disables the
  button, and the 404 comes from an app without a DaaS URL. "Workflow State Not Updating After
  Transition" says which causes DaaS 0.1.99 fixed (a filter hook's error refuses the transition, the
  unscoped write, the `warning` in the response) and that administrators pass every gate from 0.1.99.
- `create-workflow/references/workflow-versioning.instructions.md` (text): The `WorkflowButton`
  sample drops `canCompare`, which Buildpad UI 3.11 does not have, and says the form renders the
  button and there is no confirmation dialog.
- `daas-platform/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/`
  since CLI 2.3: the Bug 22 rule names the root layout `app/[lang]/layout.tsx` and
  `app/[lang]/(authenticated)/layout.tsx`.
- `daas-platform/references/nextjs.instructions.md` (text): Every page the Buildpad CLI scaffolds is
  under `app/[lang]/` since CLI 2.3: the root layout sample is `app/[lang]/layout.tsx`.
- `grant-module-access/SKILL.md` (text): `WorkflowButton` filters key-gated commands by the user's
  module access from Buildpad UI 3.1.0, and from DaaS 0.1.99 the transition endpoint lets an
  administrator pass.
- `manage-scope/SKILL.md` (text): Every page the Buildpad CLI scaffolds is under `app/[lang]/` since
  CLI 2.3: the scope picker page is `app/[lang]/select-scope/page.tsx`. The scope picker and
  `ScopeGuard` samples navigate with the CLI's `useLocaleRouter`, not `useRouter` from
  `next/navigation`.
- `manage-scope/references/scope-client.instructions.md` (text): Every page the Buildpad CLI
  scaffolds is under `app/[lang]/` since CLI 2.3: the scope picker page is
  `app/[lang]/select-scope/page.tsx`, the root layout `app/[lang]/layout.tsx`, and `ScopeProvider`
  is shown in the authenticated layout, never the root layout (Bug 22). The picker sample uses
  `useLocaleRouter` and sits in `app/[lang]/(authenticated)/select-scope/page.tsx`, where
  `useDaaSContext` has its provider; the missing-scope redirect moves from a root-layout
  `redirect('/select-scope')`, which loops, to the CLI's middleware; `useScopeErrorHandler` uses
  `useLocaleRouter`.
- `worker-http/SKILL.md` (text): `x-buildpad-auth` takes `user`, `key` or `public` (or an array), as
  the Platform and the worker starter read it: a webhook route is `public` and verifies the
  provider's signature, and works only when `WORKER_AUTH_PUBLIC` is `true`. The variable table adds
  `WORKER_AUTH_USER`, `WORKER_AUTH_KEY` and `WORKER_AUTH_PUBLIC`, and Step 2 says the worker
  starter's `src/http.ts` already implements the contract.

## v11.1.0

On an Engine project, a JSON-string value for a `json` field is sent JSON-encoded. Install it with
`npx skills add buildpad-ai/skills#v11.1.0`. It is a MINOR release: the changed text is for Engine
projects only, no skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

- **`migrate-to-engine`, Part B step 3 (data calls):** a value for a `json` field that is a JSON
  string (a bare text, not an object or array) is sent JSON-encoded (`JSON.stringify("hello")`).
  Engines up to 0.1.0-dev.36 read a string sent to a `json` field as JSON text and refuse `hello`
  as invalid JSON (22P02), where Supabase stored it as a JSON string; the encoded form works on
  every version. Objects, arrays, numbers, booleans and null are sent as they are. Found moving a
  project whose app wrote bare strings to a `json` field.

### Supabase projects

Nothing a Supabase project's agent reads changes: the changed text is for Engine projects only.

## v11.0.0

Two skills are added, `add-keyboard-shortcuts` and `worker-http`. Install it with
`npx skills add buildpad-ai/skills#v11.0.0`. It is a MAJOR release, because an existing file that a
Supabase project's agent reads changes (see **Supabase projects** below). No skill is removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

- **New skill `add-keyboard-shortcuts`:** Atlassian-style keyboard shortcuts for a Buildpad app, or
  existing ones brought up to the standard: one shortcut registry and a shared hook, a `?` dialog
  that lists every shortcut, `/` to search, `c` to create, `g` then a key to navigate, Ctrl/Cmd+K,
  `j`/`k` to move through lists, Esc that closes only the topmost layer, no shortcut while the person
  is typing, macOS and Windows labels, `aria-keyshortcuts` and tooltips, keys pressed inside
  sandboxed iframes, a per-user switch to turn shortcuts off, and a Playwright proof checklist. True
  for both kinds of project; no backend-specific step.
- **New skill `worker-http`:** an opt-in HTTP endpoint for a Buildpad runtime worker, called from the
  app: when to use it instead of the RabbitMQ queue (streaming, long requests, webhooks, a small
  stateful API), the worker's code contract (listen on `PORT`, `GET /health`, an optional
  `GET /openapi.json` with the `x-buildpad-auth` and `x-buildpad-stream` extensions), the three kinds
  of caller and how the worker checks each (a signed-in user's token through the data API's
  `/api/users/me`, a server-side worker key, a provider-signed webhook), CORS from
  `ALLOWED_ORIGINS`, and the streaming rules (SSE, a ping every 15 seconds, stop work when the
  client leaves). True for both kinds of project; no backend-specific step.
- **`worker-messaging`:** a note before Step 1 points to `worker-http` for work that must answer a
  request directly rather than run as a queued job.

### Supabase projects

These files are new:

- `add-keyboard-shortcuts/SKILL.md` (new-file): Atlassian-style keyboard shortcuts with one
  registry, a `?` help dialog, sequences, Esc by layer and a per-user off switch.
- `worker-http/SKILL.md` (new-file): an opt-in HTTP endpoint for a runtime worker, when to use it
  instead of the queue, `PORT` and `/health`, `/openapi.json` extensions, user, key and webhook
  callers, CORS and SSE streaming rules.

This file changes, with its reason:

- `worker-messaging/SKILL.md` (text): a note before Step 1 points to the new `worker-http` skill for
  work that must answer a request directly (streaming, long requests, webhooks) rather than run as
  a queued job.

## v10.5.0

Customers in Production: on an Engine project with Customer tenants, customers can now exist in
Production as well as in Development, and the application reads its customer host map from a
variable the Buildpad platform writes on each branch, in place of a committed file. Install it with
`npx skills add buildpad-ai/skills#v10.5.0`. It is a MINOR release: every changed text is for Engine
projects only, no skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

The Platform writes `BUILDPAD_CUSTOMER_HOSTS` (JSON slug → tenant id) as a server variable on each
Amplify branch of the main app: Development's customers on `main`, Production's on `production`. A
member writes it and redeploys with **Update and redeploy** on the Customers page. `get_project_detail`
lists Production's customers as `productionCustomers` beside `customers`. The Platform also sets
`BUILDPAD_ONBOARDING_KEY=off` on `production` (Amplify drops an empty value): self-onboarding is
Development's only. TS-H1 is reworded in place: the map is the one the Platform writes, read on the
server and never committed.

- **`add-multitenancy`:** section 14 of the guide `engine-customer-tenants` reads the map from
  `process.env.BUILDPAD_CUSTOMER_HOSTS` (`parseCustomerHosts`: one-label slugs and non-empty string
  ids only; a missing, empty, unparsable or non-object value is the empty map, logged once as
  `customer_hosts.empty` without the value), with the `amplify.yml` line that writes it into
  `.env.production`. It says that one piece of code serves both Environments, that a new customer is
  served after Update and redeploy (14.6, rewritten), that `productionCustomers` sits beside
  `customers`, that the variable is the Platform's and never set with `amplify_set_env_vars`, how to
  give development a value (`.env.local`), and that display names are optional. An application that
  committed `config/customer-hosts.ts` with tenant ids replaces it. Sections 1, 11 (three symptoms
  changed, one new), 12, 13 (self-onboarding is Development's only), 15 and 15.7 follow.
- **`add-customer-onboarding`:** an onboarding key of `off`, in any case, is no key, as an unset or
  empty one is. With no key the sign-in page shows no sign-up link, the three pages are not found,
  the four routes answer 404 before anything else (they answered 503 before), and `settleTenant`
  keeps `NO_CUSTOMER` for a person with no customer. The skill says self-onboarding is
  Development's only, and that the Platform manages the key and `BUILDPAD_SIGNUP_MAIL`.
- **`add-external-oauth`:** the unknown-host troubleshooting row says the map comes from
  `BUILDPAD_CUSTOMER_HOSTS` and Update and redeploy.
- **`create-api-route`, `authentication-proxy`:** TS-H1's new wording.
- **`debugging-and-error-recovery`:** the customer-host and sign-up rows follow.
- **Repository check:** `CONTRIBUTING.md` gains "Variables the Platform manages"
  (`BUILDPAD_ONBOARDING_KEY`, `BUILDPAD_SIGNUP_MAIL`, `BUILDPAD_CUSTOMER_HOSTS`). A new test runs
  the guide's own map parser and the onboarding module's key reader, with their types stripped, and
  checks that no guide commits a slug-to-tenant map, that the pages and routes are gated on the key,
  and that no file names the host map with the `NEXT_PUBLIC_` prefix. Spec
  `.kiro/specs/production-customers/`.

Apps built with the CLI's `external-oauth-engine` module get the same reader from the CLI release
that knows `BUILDPAD_CUSTOMER_HOSTS`.

### Supabase projects

No file that a Supabase project's agent reads changes. The changed files are Engine-only, or the
change stands in an Engine passage.

## v10.4.0

XAppHub sign-in at customers: on an Engine project with Customer tenants, XAppHub sign-in now
reaches customers where the Buildpad platform says so, and the skills tell the agent how to build
it. Install it with `npx skills add buildpad-ai/skills#v10.4.0`. It is a MINOR release: every new
text is for Engine projects only, no skill is added, removed or renamed, and the "Establish the
backend first" procedure stays at version 1.

TD-9 (XAppHub sign-in in a customer, the Platform's Decision 21 (b)) is met, so TS-N3 is retired.
The condition now lives in the text, per project: XAppHub sign-in is available only where
`get_project_detail` reports the `my-apps` connector's `externalSignIn.customers.reached` as true,
which it does once a project Admin has confirmed on the Platform's Customers page that the
application names each customer's tenant at sign-in from its host name. Where the field is absent
(the Platform does not offer it, as on production today) or `reached` is false, the agent tells the
developer and stops, as before. TS-N3m says so, and TS-X1 is new: the start route and the callback
each take the tenant from the request's host through the customer host map, a subdomain the map
does not name answers 404 before any redirect to XAppHub, the bare host stays the Blueprint for the
developers' own sign-in, `redirect_uri` is the request's own checked origin, and the tenant is never
read from `state`, a query parameter or a cookie. TS-H1 is reworded in place: its only use of the
map without a session is this sign-in.

- **`add-multitenancy`:** the guide `engine-customer-tenants` gains section 15, XAppHub sign-in at
  customers:
  - what to do for each answer of `get_project_detail` (no connector, `customers` absent, `reached`
    false or true), and the "on for N of M customers" the developer is told;
  - `signInTenantOf(headers)` beside section 14's matcher: `customer`, `blueprint` or `unknown`,
    from the host only;
  - the start route's 404 before the redirect, and `redirect_uri` from `publicOrigin()`; the
    callback resolving the host again and sending the customer's id as `X-Tenant-Id`;
  - a customer's starting role (set on the Platform's Customers page, not with the
    `external-sign-in` tool), the redirect URLs the Connectors page lists and that are added in
    XAppHub by hand, the three facts to tell the developer, the CLI's `external-oauth-engine` module
    in the mode `customer-tenants`, and tests.

  Sections 1, 4, 5.3, 11 (four symptoms) and 12 (four review checks) follow.
- **`add-external-oauth`:** TS-N3m and TS-X1 in place of TS-N3. Step 1 names the customer hosts'
  callbacks, Step 3 says to check that the installed routes take the tenant from the host, the
  sign-in's step 4 and "Accounts and roles" name the host's customer, and two troubleshooting rows
  are new.
- **`create-api-route`, `authentication-proxy`:** TS-H1's new wording.
- **Repository check:** TD-9 is met; TS-N3 is retired; TS-N3m and TS-X1 are registered. A new test
  runs the guide's own host matcher and `signInTenantOf`, with their types stripped, against host
  cases (one label, port, case, lookalikes, two labels, the bare and development hosts), and checks
  that the guide's start route refuses an unknown host before it redirects and that neither route
  reads a tenant from the query, `state` or a cookie. Spec `.kiro/specs/xapphub-customer-sign-in/`.

### Supabase projects

No file that a Supabase project's agent reads changes. The changed files are Engine-only, or the
change stands in an Engine passage.

## v10.3.0

Customer hosts: on an Engine project with Customer tenants, the Buildpad platform serves the
application on one host name per customer (`<slug>.<customer domain>`), and the skills now tell the
agent how to build it. Install it with `npx skills add buildpad-ai/skills#v10.3.0`. It is a MINOR
release: every new text is for Engine projects only, no skill is added, removed or renamed, and the
"Establish the backend first" procedure stays at version 1.

TD-18 (a host name per customer, with each customer's `slug` in `get_project_detail`) is met, so
TS-N2 is retired. TS-N2m takes its place: a public (signed-out) page of one customer is still not
available, until TD-8, but it no longer forbids the map that customer hosts need. TS-H1 is new:
the application maps each customer's `slug` to its `id` with a committed map copied from
`customers[]`. The map only chooses which entry of the signed-in person's own list to enter. On a
customer's host the application enters that customer without a chooser and refuses a non-member
without signing them out. It answers 404 for an unmapped subdomain, and builds a redirect from the
request's host only when that host is in the map.

- **`add-multitenancy`:** the guide `engine-customer-tenants` gains section 14, Customer hosts:
  - `config/customer-hosts.ts` and an Edge-safe `lib/customer-host.ts`. The matcher accepts exactly
    one DNS label of the customer domain, and refuses lookalikes such as `evil-<domain>` and
    `<slug>.<domain>.evil.com`;
  - the middleware answers 404 for an unmapped subdomain;
  - `settleTenant`, the login route and the list, switch and decline routes on a customer's host. A
    non-member gets 403 `NOT_A_MEMBER`, and this host's new cookies are dropped with no sign-out,
    which would end the person's sessions on every host;
  - `publicOrigin()` puts the mapped customer host first, rebuilt from the checked name;
  - development on `<slug>.localhost`, the unit and Playwright tests, and adding a customer host.

  Section 4 holds TS-N2m. Sections 1, 11 and 12 gain the status, three symptoms and four review
  checks.
- **`create-api-route`:** the Engine routes reference holds TS-N2m and TS-H1, and says what the four
  sign-in routes do on a customer's host.
- **`authentication-proxy`:** the reference holds TS-N2m and TS-H1, and says how `publicOrigin()`
  keeps redirects on the request's customer host.
- **`add-mcp-server`:** a consent opened on a customer's host redirects, checks `Origin` and binds the
  customer on that host. Discovery stays on `MCP_RESOURCE_URL`.
- **`debugging-and-error-recovery`:** three rows. A 404 "There is no customer at this address."; the
  chooser on a customer host, where the hosting does not pass the host name; and "Your account does
  not belong to <customer>.".
- **Repository check:** TD-18 is registered and met; TS-N2 is retired; TS-N2m and TS-H1 are
  registered. The pattern was built and tested first in the xLMS application (spec
  `.kiro/specs/customer-hosts/`).

### Supabase projects

No file that a Supabase project's agent reads changes. The changed files are Engine-only, or the
change stands in an Engine passage.

## v10.2.0

The xBot connector's guide is now part of the skills. Install it with
`npx skills add buildpad-ai/skills#v10.2.0`. No existing file changes, so this is a MINOR release.

- `create-service/references/xbot.instructions.md` is new. It tells the agent what it means for the
  project's repository when the xBot software factory is connected: which `xbot/*` branches and
  `xbot:` pull requests are xBot's, how to ask for a change with `/xbot fix` on one of its pull
  requests, and how to send a problem to xBot through its signal API from server-side code, with the
  key in a server-only variable. The agent finds it as it finds every connector's guide, by the
  provider key (`xbot`) in `get_project_detail`'s `connectors[]`.
- The file was written on the Buildpad Platform and shipped only in its vendored copy of the
  skills, so every sync of a release deleted it.

### Supabase projects

No existing file changes. This file is new:

- `create-service/references/xbot.instructions.md` (new-file)

## v10.1.0

Customers can sign themselves up on an Engine project with Customer tenants and Self-onboarding on,
and a new skill builds the flow. Install it with `npx skills add buildpad-ai/skills#v10.1.0`. This
is stage S4 of `customer-self-onboarding`, opened when the Platform switched Self-onboarding on (dev,
19 November 2026) with Engine 0.1.0-dev.23 (ledger entries 204 and 205). It is a MINOR release: one
skill is added, every other new text stands in text for Engine projects only, no skill is removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

TS-N1 ("customers that sign themselves up are not available") is retired. TS-O1 takes its place:
customers sign themselves up only while the project's Self_Onboarding is on, which `selfOnboarding`
in `.buildpad/project.json` says; while it is off the developer is told how a project Admin turns it
on. ES-17n is new: in the mode `scope`, a workspace a person creates for themselves as a scope node
is not available.

- **New skill `add-customer-onboarding`:** on an Engine project with Customer tenants and
  Self-onboarding on, a person signs up, confirms their email, creates their company and becomes its
  Administrator. The skill establishes the backend, the tenancy mode and `selfOnboarding` first, and
  stops in the mode `scope` (ES-17n) or with Self-onboarding off (TS-O1). It then sets up:
  - the mail provider and the bot check (Cloudflare Turnstile as the example);
  - `BUILDPAD_ONBOARDING_KEY` in one server-only module, and the guarded `amplify.yml` line that
    makes the key readable at run time;
  - `clientAddress`, which sends the caller's address as `X-Onboarding-Client-Address` (from
    `CloudFront-Viewer-Address` on Amplify Hosting) so sign-ups are limited per person rather than
    per app;
  - the sign-up, verify, resend and create-your-company routes and pages, with the Engine's answers
    and what the app shows for each.

  Its reference `engine-customer-onboarding.instructions.md` holds the code, for Engine projects only.
- **`add-multitenancy`:** the chooser compares scope workspaces with self-signed-up customers
  (ES-17n). The guide `engine-customer-tenants` gains:
  - §5.5, sign-in with Self-onboarding on: a person with no customer is offered to create one, and
    an unverified sign-in answers `EMAIL_NOT_CONFIRMED`;
  - §5.6, the middleware and the shared server client: the CLI's middleware read a session bound to
    no customer as signed out (the Engine answers it with 403 at `GET /auth/v1/user`), so a person
    who had just signed in looped back to sign-in, and `lib/supabase/server.ts` sends no
    `X-Tenant-Id` in this mode;
  - in §5, `settleTenant` runs only in the login route: the layout redirects to `/choose-customer`.
    §5 now points to `create-api-route` for the routes' code, and gives the current customer's code;
  - §13, with TS-O1. With Self-onboarding on, new customers are created from Release 1, so a later
    change in the Blueprint reaches no customer until a later Release (§1, §7.1, §10);
  - its tree and review checks for the flow.
- **`add-users`:** TS-O1 replaces TS-N1; inviting further people into a customer stays here.
- **`manage-scope`:** ES-17n.
- **`authentication-proxy`:** in the mode `customer-tenants` with Self-onboarding on, sign-up is
  available through `add-customer-onboarding`, in the skill and its reference.
- **`security-and-hardening`**, **`references/security-checklist.md`**, **`agents/security-auditor`:**
  the sign-in exception for the flow, plus three checks:
  - the key is read only on the server, never with a `NEXT_PUBLIC_` prefix;
  - the bot check runs before the Engine call;
  - new and existing addresses get the same text.
- **`create-api-route`:** in the mode `customer-tenants`, `settleTenant` gains the `SELF_ONBOARDING`
  switch the guide's copy has, and runs only in the login route.
- **`create-project`:** with Self-onboarding on, sign-up is available through
  `add-customer-onboarding`, and the sign-in route sends no `X-Tenant-Id` in the mode
  `customer-tenants`.
- **`debugging-and-error-recovery`:** eight rows for the flow:
  - no mail;
  - a sign-in loop;
  - "Sign-up is not available right now.", with the log event that names its cause;
  - a bot check that always fails;
  - a Blueprint change that reaches no new customer;
  - 429 after five;
  - 503 on create;
  - 409 with no published Release.
- **Repository check:** rule R16 fails a file that names the onboarding key with the `NEXT_PUBLIC_`
  prefix, and a `'use client'` block that reads the key or imports the module that sends it. TS-O1
  and ES-17n are registered; `met` gains `TD-7`.

### Supabase projects

No existing file changes. These files are new:

- `add-customer-onboarding/SKILL.md` (new-file): on a Supabase project it says that customers that
  sign themselves up need a Buildpad Engine project with Customer tenants, and stops.
- `add-customer-onboarding/references/engine-customer-onboarding.instructions.md` (new-file): the
  flow's code, for Engine projects only; a Supabase project's view holds none of it.

## v10.0.0

Two skills are added, `add-notifications` and `atomic-writes`. Install it with
`npx skills add buildpad-ai/skills#v10.0.0`. It is a MAJOR release, because two existing files that
a Supabase project's agent reads change (see **Supabase projects** below). No skill is removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

- **New skill `add-notifications`:** installs the Buildpad UI Notifications module
  (`@buildpad/ui-notifications`, CLI target `notifications`) instead of a hand-built bell. One
  standard `notifications` collection (recipient by user id, or by email for people without an
  account, who get the digest only), read and update of `read_at` only where `recipient =
  $CURRENT_USER`, and a `recipient` clause on every request because administrators bypass that rule.
  The shared provider, the header bell and the `/notifications` inbox (tabs filtered on the server,
  keyset paging, `?filter=`/`?id=` in the URL through `nextUrlState`, keyboard, one pane on phones),
  with slots to preview the record, act on it and reply in place with the ui-comments `Composer`.
  The `notifications` service and hooks make the rows (no self-notice, a unique `dedupe_key`,
  replies merged into one unread row), and a daily digest emails what is still unread. It covers
  moving an app that has its own bell (Chisel `feedback_notifications`, XCRM `crm_notifications`)
  onto the standard. True for both kinds of project; no backend-specific step.
- **`add-comments`:** step 6 and Related skills point to `add-notifications` for the in-app bell and
  inbox.
- **`buildpad-reference`:** the Opt-in Modules table gains a Notifications row.
- **New skill `atomic-writes`:** preventing race conditions and overbooking on an Engine project
  (data service 2026.11.01, Engine 0.1.0-dev.28): a conditional single-item PATCH (`condition`,
  `409 CONDITION_NOT_MET`) with `_inc`/`_dec` for stock, seat, quota and counter claims; optimistic
  locking with a `version` field; and filter hooks that run `services.transaction` with
  `readOne(id, { lock: 'update' })` when several rows change together, with its options, error codes
  and the gotchas found in real use. Its references give Next.js route handlers and a concurrency
  verification recipe. On a Supabase project it says the feature is not available and stops.
- **`hooks-extensions`**, **`create-service`:** point to `atomic-writes` from their Engine text.

### Supabase projects

These files are new:

- `add-notifications/SKILL.md` (new-file): the standard in-app notifications with a bell, an inbox
  with inline reply, recipient-only permissions, the notify service and hooks, and a daily digest.
- `atomic-writes/SKILL.md` (new-file): on a Supabase project it says that conditional updates and
  transactions are Buildpad Engine features that are not available, and stops.

These files change, each with its reason:

- `add-comments/SKILL.md` (text): step 6 and Related skills point to `add-notifications` for an
  in-app bell and inbox, whose `notify` service the same events go through.
- `buildpad-reference/SKILL.md` (text): the Opt-in Modules table gains a row for the Notifications
  module (`@buildpad/ui-notifications`, CLI target `notifications`) and its skill
  `add-notifications`.

## v9.3.0

XAppHub sign-in can give new accounts a starting role. Install it with
`npx skills add buildpad-ai/skills#v9.3.0`. Engine 0.1.0-dev.25 (data service 2026.11.13) lets a
tenant administrator name one role that the Engine gives to new XAppHub accounts whose verified
email is in listed domains, so their first session already holds it (Engine ledger entry 207,
`external-sign-in-default-role`). It is a MINOR release: every changed text is in text for Engine
projects only, no skill is added, removed or renamed, and the "Establish the backend first"
procedure stays at version 1.

ES-7 is reworded: a user's first XAppHub sign-in still creates an account with no role, unless a
tenant administrator has named a starting role for the user's email domain. The application still
writes no role.

- **`add-external-oauth`:** in "Accounts and roles", the starting role: what it does, how to set and
  clear it (MCP `external-sign-in` `set_default_role` / `clear_default_role`, or
  `PUT`/`DELETE /api/auth/external-sign-in/default-role`), its limits, and that the application never
  assigns the role itself.
- **`add-users`**, **`create-tests`**, **`migrate-to-engine`**, **`agents`** (`test-engineer`): ES-7 reworded.
- **Repository check:** the guard test's ES-7 text follows CONTRIBUTING.

### Supabase projects

Nothing a Supabase project's agent reads changes: every changed text is in text for Engine
projects only.

## v9.2.0

Customer_Tenants are now available on the Buildpad platform, and the skills say how to build for
them. Install it with `npx skills add buildpad-ai/skills#v9.2.0`. This is the second stage of
`customer-tenant-skills`, opened when the Platform switched Customer_Tenants on in production
(9 November 2026). In the mode `customer-tenants` an application signs people in without naming a
tenant, lets them choose their customer, and takes the current customer from the session; structure
is built in the Blueprint and reaches each customer when it is created. Releases, which carry later
changes to existing customers, are not available yet. It is a MINOR release: every new text stands
in text for Engine projects only, no skill is added, removed or renamed, and the "Establish the
backend first" procedure stays at version 1.

TS-N0 ("Customer_Tenants are not offered yet") is retired. TS-B (sign-in, switch and current
customer) and TS-Cn (structure is built in the Blueprint; no Releases yet) are copied into the files
`tools/repo-check/tenancy-statements.json` names.

- **`add-multitenancy`:** the chooser no longer stops at "not offered yet". The guide `engine-customer-tenants` gains its S2 sections: signing in and the current customer (the four app routes, `lib/auth/tenants.ts` with `listTenants`, `switchTenant` and `settleTenant`, the chooser, switch and current-customer rules, and the Engine's answers with what the app shows), scopes inside a customer, structure built in the Blueprint (roles by id with the four seeded ids, cron jobs arriving inactive), people, planning, what to check when something goes wrong, and review checks.
- **`manage-scope`:** scopes live inside each customer: the URI rule, scope types looked up by name, no root type or first-level node; in its Engine scope reference and scope client reference too.
- **`authentication-proxy`:** TS-B and the four auth routes of the guide, in the skill and its reference; `NEXT_PUBLIC_BUILDPAD_TENANT_ID` stays the Blueprint's id.
- **`create-api-route`:** in its Engine routes reference, a section for the mode `customer-tenants` with TS-B, the login route without `X-Tenant-Id`, `lib/auth/tenants.ts`, the tenants, switch and decline routes, and the answers the forwarder passes back.
- **`create-project`:** TS-B in the Critical Rules, and the Blueprint's tenant id, in the skill and its environment reference.
- **`add-buildpad`:** TS-B, and the CLI's generated sign-in route replaced in this mode; `DaaSProvider` starts in the new customer after a switch.
- **`buildpad-reference`:** TS-B and the reload after a switch.
- **`add-microapp`:** TS-B; every app reads the current customer from the session, and only the main app offers the switch.
- **`add-mcp-server`:** TS-B; the consent step signs in without `X-Tenant-Id` and switches before storing the session.
- **`create-collection`:** TS-Cn, and the URI rule in Scope and its standard fields reference.
- **`create-rbac`:** TS-Cn, roles named by id, the `scope_config` rule, and people screens acting in the current customer.
- **`create-workflow`**, **`hooks-extensions`**, **`create-service`**, **`add-comments`:** TS-Cn.
- **`add-cron`**, **`create-cron`:** TS-Cn, and cron jobs arrive inactive in a new customer.
- **`add-i18n`:** TS-Cn; `languages` rows are data; the URI rule in its content translations reference.
- **`add-files`:** TS-Cn; folders are rows, per customer.
- **`create-form-builder`:** TS-Cn; a form definition is a row; the URI rule in its reference.
- **`grant-module-access`:** TS-Cn; module access keys belong to the structure.
- **`daas-platform`:** TS-Cn in the Backend-First Rule; the Blueprint's tenant id; TS-B in its data API reference; the URI rule in its built-in features reference; no MCP tool reaches a customer.
- **`add-users`:** people in the current customer, existing accounts attached as invitations, and the Platform's own accounts left alone.
- **`spec-driven-development`**, **`create-feature`**, **`idea-refine`:** a plan says what is per customer and what is shared through the Blueprint; `create-feature`'s `ScopeProvider` root is the current customer's node.
- **`create-tests`:** a script that signs in as a customer's person sends no `X-Tenant-Id` and switches.
- **`debugging-and-error-recovery`:** five rows for the mode `customer-tenants` in the decision tree.
- **`security-and-hardening`**, **`references`** (`security-checklist.md`), **`agents`** (`security-auditor`, `test-engineer`): the review checks for the mode `customer-tenants`.
- **Repository check:** `tenancy-statements.json` marks TD-1 met, so R15 retires TS-N0 and requires TS-B and TS-Cn.

### Supabase projects

Nothing a Supabase project's agent reads changes: every new text is in text for Engine projects
only, and no file gains the "Establish the backend first" procedure.

## v9.1.0

Skills now know that an Engine project's customers may each be a tenant of their own
(Customer_Tenants), which the Buildpad platform does not offer yet. Install it with
`npx skills add buildpad-ai/skills#v9.1.0`. This is the first stage of `customer-tenant-skills`:
every skill that names the project's tenant first establishes the tenancy mode, from the field
`tenancy` of `.buildpad/project.json` or the developer's recorded answer, and says that
Customer_Tenants are not available yet instead of building a substitute (no tenant column, no
project made by hand per customer, no host credential in the application). It is a MINOR release:
every new text stands in text for Engine projects only, no skill is added, removed or renamed, and
the "Establish the backend first" procedure stays at version 1. The procedure is added to 12
existing files (see **Supabase projects** below).

Twelve Tenancy statements (TS-A, TS-B, TS-Cn, TS-Cm, TS-N0 to TS-N7) are worded once in
`CONTRIBUTING.md` and `tools/repo-check/tenancy-statements.json`; this release copies TS-A and
TS-N0 to TS-N7. TS-A ("On an Engine project with Customer_Tenants each customer of the application
is a tenant of its own …") stands next to every copy of ES-3, ES-4, ES-5, ES-7 and ES-9.

- **`add-multitenancy`:** the Gate, and a chooser between scopes, Customer_Tenants and a project per customer, with the limits of each and the Tenancy check; a new guide `references/engine-customer-tenants.instructions.md` (Engine projects only) with the mode's status, what it is, what never to do, what is not available and how workers and tests behave. Its reference gains TS-A.
- **`manage-scope`:** TS-A next to ES-9 and in Steps; TS-N0 (Customer_Tenants are not offered yet: use scopes); TS-A in its Engine scope reference.
- **`authentication-proxy`:** the Gate, and TS-A next to ES-4 and ES-5 in the skill and its reference.
- **`create-api-route`:** TS-A after the Gate; TS-A and TS-N2 (no public page per customer) in its Engine routes reference.
- **`create-project`:** TS-A after the Critical Rules and the environment, in the skill and its environment reference.
- **`add-buildpad`:** TS-A after the Gate.
- **`buildpad-reference`:** the Gate and TS-A.
- **`add-microapp`:** TS-A next to ES-3 and ES-4 in the skill, its app URLs reference and its deployment topology reference.
- **`add-mcp-server`:** TS-A after the Gate.
- **`create-collection`:** TS-A in Standard Field Groups and Scope, and in its standard fields reference.
- **`create-rbac`:** TS-A after the Gate.
- **`create-workflow`:** TS-A after the Gate.
- **`add-cron`:** TS-A after the Gate.
- **`create-cron`:** TS-A after the Gate.
- **`hooks-extensions`:** TS-A after the Gate.
- **`create-service`:** TS-A after the Gate.
- **`add-i18n`:** TS-A in Step 7 and in its content translations reference.
- **`add-comments`:** the Gate and TS-A.
- **`add-files`:** TS-A after the Gate.
- **`create-form-builder`:** the Gate and TS-A in the skill; the Gate and TS-A in Multi-Tenancy / Scopes of its reference.
- **`grant-module-access`:** TS-A after the Gate.
- **`daas-platform`:** TS-A in Environment Variables, and in its built-in features, data API and MCP tools references.
- **`add-users`:** the Gate; TS-A and TS-N1 (customers that sign themselves up are not available) in The Data Layer.
- **`spec-driven-development`:** the Gate and TS-A in DaaS-Specific Considerations.
- **`create-feature`:** the Gate and TS-A in Planning Process and Scope-Aware Context Pattern.
- **`idea-refine`:** the Gate; TS-A and a pointer to `add-multitenancy` in DaaS Platform Check.
- **`worker-messaging`:** TS-A after the Gate; TS-N4 (a worker acts in the Blueprint only) after ES-14n.
- **`create-tests`:** TS-A in Authentication Setup, and how tests treat Customer_Tenants: they sign in to the Blueprint, a customer's path needs a customer made for testing, and a test never creates, suspends or deletes a customer.
- **`agents`:** `test-engineer`: TS-A and the same test text; `security-auditor`: TS-A in DaaS-Specific.
- **`debugging-and-error-recovery`:** TS-A after the Gate.
- **`security-and-hardening`:** TS-A in DaaS-Specific Security.
- **`references`:** `security-checklist.md`: TS-A in Authentication.
- **`add-external-oauth`:** TS-A and TS-N3 (XAppHub sign-in is not available with Customer_Tenants) in On an Engine project.
- **`migrate-to-engine`:** TS-A and TS-N7 (moving an app built on scopes into Customer_Tenants is not available), TS-A in Part B and in its app code reference.
- **Repository check:** a new rule R15 checks that every Tenancy statement is copied word for word,
  only into text for Engine projects, only while it is live, and next to every ES anchor; and that
  the Tenancy check (`tools/repo-check/tenancy-check.md`) is copied byte for byte into exactly its
  two files. Nine rows of `skill-map.json` move from reworded to backend-gated (BP), and the same
  rows of `backend-aware-skills`' Skill map are amended.

### Supabase projects

Nothing a Supabase project's agent follows changes. The "Establish the backend first" procedure is
added at the top of 12 files of 9 skills, which now hold text for Engine projects:

- `add-multitenancy/SKILL.md`
- `add-multitenancy/references/multitenancy.instructions.md`
- `authentication-proxy/SKILL.md`
- `authentication-proxy/references/authentication-proxy.instructions.md`
- `create-form-builder/SKILL.md`
- `create-form-builder/references/form-builder.instructions.md`
- `add-comments/SKILL.md`
- `add-users/SKILL.md`
- `buildpad-reference/SKILL.md`
- `create-feature/SKILL.md`
- `idea-refine/SKILL.md`
- `spec-driven-development/SKILL.md`

The repository check removes the procedure before it compares a Supabase view with `v1.0.0`, and
every other new text is stripped from a Supabase project's kit, so no `supabase-view-changes`
entry is written.

Read through by Claude (agent) on 7 November 2026, on the integration branch
`feat/customer-tenant-skills-s1`: the Engine view of each of the 34 folders, and the Supabase view
against `origin/main` (Gate hunks only).

## v9.0.0

One skill is added, `add-comments`. Install it with `npx skills add buildpad-ai/skills#v9.0.0`.
This release also has lessons from moving a SaaS project (a main app and a Multi-Zones microapp)
to the Engine and connecting its app's own MCP server to Amazon Quick, and OAuth sign-in for the
hosted connectors of `add-mcp-server`. It is a MAJOR release, because two existing files that a
Supabase project's agent reads change (see **Supabase projects** below). No skill is removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

- **New skill `add-comments`:** the standard comment (discussion) field of a Buildpad app, or an
  existing one brought up to the standard: social @mentions, pasted and uploaded images with a
  viewer, replies at any depth, an emoji picker, one-click reactions and email notifications for
  mentions and replies. It covers the data model (a self-referencing parent and thread root, a
  photos column, a reactions table), the server hooks that stamp and validate every comment, one
  shared editor component, the recursive thread list, silent refetching, and a proof with
  throwaway users.
- **Stored code's allowed hosts and keys** (`create-cron`, `create-service` and its Custom
  services and Stripe references, `hooks-extensions` and its Engine services reference,
  `daas-platform`'s built-in features, `add-microapp`'s cross-service communication and
  `migrate-to-engine`): on an Engine project, a host for `services.fetch`
  (`EXTENSION_ALLOWED_DOMAINS`) and a key for `services.env` are set by the user in the
  project's **Environment Variables** (the Engine list) on the Buildpad platform and applied, not
  asked of an operator. Engine text only.

- **`migrate-to-engine`, Part B step 6** and its App code reference: what the app scan does not
  catch. Scope items get new ids and each `uri_path` is nested under the project's own scope item
  (`/<project type id>:<tenant id>/<region type id>:<region id>`), so a hard-coded scope URI or
  region id is answered 403 `FORBIDDEN_SCOPE`; role ids can change, so find roles by name; and
  custom `daas_users` fields are not moved, so create them again (a boolean with a default
  nullable, because it cannot be added as not-null to a table with rows).
- **`add-external-oauth`:** the XAppHub connector registers only
  `https://<branch>.<Amplify default domain>/api/auth/callback` and the localhost callback. A
  custom domain, or a callback in a microapp or zone, is added in XAppHub by hand; XAppHub refuses
  any other redirect URI. Said in the Engine part's Step 1 and Troubleshooting, and in Step 0 and
  Step 3.
- **`add-mcp-server`, step 6, hosted connectors:** a new step for claude.ai, ChatGPT and Amazon
  Quick, which sign in with OAuth 2.1 (PKCE S256) and Dynamic Client Registration. The app is a
  stateless authorization server: its discovery documents, register, authorize, consent and token
  endpoints, each with the checks it makes. Redirect URLs are an exact-match allow-list in
  `MCP_ALLOWED_REDIRECT_URIS`, checked at register and again at authorize; `MCP_RESOURCE_URL` and
  `MCP_OAUTH_SECRET` are set with `amplify_set_env_vars` and written to `.env.production`. The
  connection gets a data API session of its own at consent, carried encrypted in the app's MCP
  tokens and refreshed at the token endpoint; on a Supabase project it is made with the service
  key (its only use, outside the tools), on an Engine project with a second sign-in on the consent
  page. Also Amazon Quick's Enterprise subscription and manual Sync, never sharing the browser's
  session (refresh-token rotation ends both), the default sign-out, and test steps.

- New skill `add-notifications`: installs the Buildpad UI Notifications module
  (`@buildpad/ui-notifications`, CLI target `notifications`) instead of a hand-built bell. One
  standard `notifications` collection (recipient by user id, or by email for people without an
  account, who get the digest only), read and update of `read_at` only where `recipient =
  $CURRENT_USER`, and a `recipient` clause on every request because administrators bypass that rule.
  The shared provider, the header bell and the `/notifications` inbox (tabs filtered on the server,
  keyset paging, `?filter=`/`?id=` in the URL through `nextUrlState`, keyboard, one pane on phones),
  with slots to preview the record, act on it and reply in place with the ui-comments `Composer`.
  The `notifications` service and hooks make the rows (no self-notice, a unique `dedupe_key`,
  replies merged into one unread row), and a daily digest emails what is still unread. It covers
  moving an app that has its own bell (Chisel `feedback_notifications`, XCRM `crm_notifications`)
  onto the standard. True for both kinds of project; no backend-specific step.
- `add-comments/SKILL.md` (text): step 6 and Related skills point to `add-notifications` for the
  in-app bell and inbox.
- `buildpad-reference/SKILL.md` (text): a Notifications row in the modules table.

### Supabase projects

This file is new:

- `add-comments/SKILL.md` (new-file): the standard comment field with social mentions, pasted
  images, replies at any depth, an emoji picker, reactions and notifications.

These files change, each with its reason:

- `add-external-oauth/SKILL.md` (text): Step 0 and Step 3 say that the XAppHub connector registers
  only the Amplify default domain's and localhost's `/api/auth/callback`, so a custom domain or a
  microapp or zone callback is added in XAppHub by hand.
- `add-mcp-server/SKILL.md` (text): a new step 6 lets hosted connectors (claude.ai, ChatGPT,
  Amazon Quick) sign in with OAuth: the endpoints and their checks, the redirect URLs as an
  exact-match allow-list in an Amplify variable, and a data API session of the connection's own,
  made at consent with `SUPABASE_SERVICE_ROLE_KEY` (`generateLink` + `verifyOtp`, outside the
  tools) and carried encrypted in the MCP tokens. Rules 1 and 2, the CORS note, the description,
  the tests and the checklist say the same.

## v8.0.0

Install it with `npx skills add buildpad-ai/skills#v8.0.0`. The Organisation Platform guide of
`create-service` gains its two recipes and their code, and the Engine text follows the Engine MCP
server's new tools (Engine 0.1.0-dev.18 and 0.1.0-dev.19). It is a MAJOR release, because existing
files that a Supabase project's agent reads change
(`create-service/references/organization-platform.instructions.md`, and the three files that carry
the reworded ES-9 in shared text). No skill is added, removed or renamed, and the "Establish the
backend first" procedure stays at version 1.

- These files were written on the Buildpad Platform (by Aditya Leksono) and shipped only in its
  vendored copy of the skills, so a sync of a release deleted them. Their text is unchanged.
- `create-service/references/organization-platform-role-assignment.instructions.md` is new: the
  exact recipe for **Automation > Role assignment** (the list, the rule form and the Test rules
  drawer on the headless `builder-core` store, the rule store, the routes and the sync), with the
  real apps' code under `create-service/assets/organization-platform/role-assignment/`.
- `create-service/references/organization-platform-people-sync.instructions.md` is new: importing
  people from the Organisation Platform as sign-in-less accounts, and an offboarding review that
  suspends (never deletes) the people the platform no longer knows, with the code under
  `create-service/assets/organization-platform/people-sync/`.
- Both recipes and their code hold for Supabase projects only. On an Engine project the guide says
  that no such code exists yet, and its rules still hold.
- The two new references carry the "Establish the backend first" procedure and each code asset its
  one-line pointer to it, as every Supabase-only file does. The help article
  `assets/organization-platform/role-assignment/content/role-assignment.mdx` carries no backend
  marker, because an MDX file cannot hold an HTML comment.
- The Organisation Platform guides and code name no company or internal app: the two apps the
  recipes come from are **App A** (multi-tenant) and **App B** (a single organisation). In the code,
  the app's own rule attributes are named `app.emailDomain` and `app.signInMethod`, and
  `ORG_COMPANY_DOMAINS` has no default domain: with none set, no account is a leaver candidate.
- **The Engine's MCP tools.** From Engine 0.1.0-dev.19 the MCP server serves `logs` (the
  application log, as `GET /api/logs` answers it) and `assets` (a file's content); the `scope` tool
  serves every scope route's action, not only `assign_user_role` and `create_config`; the `users`
  tool's `update` takes `add_roles` and `remove_roles`; `cron` gains `recent_history` and `stats`,
  and `services` gains `run_test`. From 0.1.0-dev.18 it serves `workflows` and
  `workflow_assignments`, and the `fields` tool adds and drops indexes and unique constraints
  (`create_index`, `drop_index`, `schema.is_unique`, `schema.add_index`) and renames a field. The
  MCP tools reference and `daas-platform` list them, with the version each needs and the REST route
  for an older Engine; `manage-scope` lets the agent set scopes up through the MCP;
  `add-i18n` makes the translation pair unique with `create_index`; `hooks-extensions` names the
  `utilities` tool; `create-rbac` and `manage-scope` say that `add_roles` binds a role at no scope.
- **ES-9 reworded** (CONTRIBUTING, and every file that carries it): scope types, items and
  collection settings are managed through the MCP `scope` tool or the routes; its reads follow the
  caller's grants and its writes are for administrators.

### Supabase projects

The new files are for Supabase projects only (each has the file marker `supabase`):

- `create-service/references/organization-platform-role-assignment.instructions.md` (new-file):
  build Automation > Role assignment from the real apps' code.
- `create-service/references/organization-platform-people-sync.instructions.md` (new-file): import
  people as sign-in-less accounts and review leavers for suspension.
- The code assets under `create-service/assets/organization-platform/` (new files), which the two
  references tell the agent to copy.
  - `create-service/assets/organization-platform/people-sync/app/api/admin/users/import/route.ts`
  - `create-service/assets/organization-platform/people-sync/app/api/admin/users/leavers/route.ts`
  - `create-service/assets/organization-platform/people-sync/app/api/admin/users/status/route.ts`
  - `create-service/assets/organization-platform/people-sync/lib/admin-user-create.ts`
  - `create-service/assets/organization-platform/people-sync/lib/admin-user-status.ts`
  - `create-service/assets/organization-platform/people-sync/lib/admin-users.ts`
  - `create-service/assets/organization-platform/people-sync/lib/org-platform/leavers.ts`
  - `create-service/assets/organization-platform/people-sync/lib/org-platform/people-import.ts`
  - `create-service/assets/organization-platform/people-sync/lib/org-platform/provenance.ts`
  - `create-service/assets/organization-platform/people-sync/sign-in-guard.patch`
  - `create-service/assets/organization-platform/people-sync/ui/OrgLeaversReview.tsx`
  - `create-service/assets/organization-platform/people-sync/ui/OrgPeopleImport.tsx`
  - `create-service/assets/organization-platform/people-sync/users-page-wiring.patch`
  - `create-service/assets/organization-platform/role-assignment/app/api/admin/org-platform/status/route.ts`
  - `create-service/assets/organization-platform/role-assignment/app/api/org-platform/sync/route.ts`
  - `create-service/assets/organization-platform/role-assignment/app/api/org-rules/route.ts`
  - `create-service/assets/organization-platform/role-assignment/app/api/org-rules/test/route.ts`
  - `create-service/assets/organization-platform/role-assignment/app/dashboard/automation/role-assignment/[ruleId]/page.tsx`
  - `create-service/assets/organization-platform/role-assignment/app/dashboard/automation/role-assignment/new/page.tsx`
  - `create-service/assets/organization-platform/role-assignment/app/dashboard/automation/role-assignment/page.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/api.ts`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/config.ts`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/connection-status.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/notices.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/role-assignment-list.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/rule-conditions.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/rule-form-page.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/styles.ts`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/test-rules-drawer.tsx`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/tokens.ts`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/types.ts`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/use-rule-book.ts`
  - `create-service/assets/organization-platform/role-assignment/components/role-assignment/use-rule-builder.ts`
  - `create-service/assets/organization-platform/role-assignment/content/role-assignment.mdx`
  - `create-service/assets/organization-platform/role-assignment/lib/org-platform/client.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-platform/onboard.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-platform/sync-hint.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/access.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/account.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/builder-config.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/catalog.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/cleanup.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/constants.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/decide.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/outcomes.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/parse.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/store.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/system-attributes.ts`
  - `create-service/assets/organization-platform/role-assignment/lib/org-rules/system-defs.ts`
  - `create-service/assets/organization-platform/role-assignment/wiring.patch`

This file changes:

- `create-service/references/organization-platform.instructions.md` (text): the rules editor is
  built as three screens on the headless `builder-core` store, never the ready-made
  `<RulesBuilder>`; `GET /org-role-assignments` lists `firstName` and `lastName` (from a platform
  updated on 2026-10-26); a new section on people import and offboarding review points to the two
  new references.

These files change only by the reworded Engine statement ES-9, which they carry in shared text:

- `add-multitenancy/SKILL.md` (text)
- `add-multitenancy/references/multitenancy.instructions.md` (text)
- `create-feature/SKILL.md` (text)

## v7.0.0

Two skills are added. Install it with `npx skills add buildpad-ai/skills#v7.0.0`. It is a MAJOR
release, because five existing files that a Supabase project's agent reads now point to the new AI
Chat module (see **Supabase projects** below). No skill is removed or renamed, and the "Establish
the backend first" procedure stays at version 1.

- New skill `add-ai-chat`: installs the Buildpad UI AI Chat module (`@buildpad/ui-chat`) instead of
  a hand-built chat UI and SSE parser. It has the agent choose the backend first, each with its own
  CLI target: browser-direct (`ai-chat-routes`, `chocolateFactoryBackend`), the default and the only
  one that streams on Amplify; or the server proxy (`ai-chat-proxy-routes`, `routeBackend`), only on
  a long-lived Node server. It says plainly that browser-direct shows the key to the browser and,
  because Chocolate Factory's CORS headers do not allow `x-agent-key` yet, needs the project key
  (`cf_…`), which reaches every agent in the project; and that browser-direct keeps transcripts in
  the browser. It covers the environment (the connector's base URL and key, the Agent ID the user
  copies from the CF Portal, `AI_CHAT_SECRET` and `chatOwner` for the proxy), mounting
  `AiChatProvider`, `AiChatButton` and `AiChatPanel` (with the `--bp-ai-chat-offset` margin) or
  `AiChatWidget`, `storageKey`, `vars` with `AiChatContextChip`, `onNavigate`, `imageHosts`, keeping
  the agent's Memory off, validation, and pushing the variables to Amplify. It talks only to the
  Chocolate Factory agent, never to the data API, so it holds for both kinds of project. It needs
  a `@buildpad/cli` release that ships the `ai-chat`, `ai-chat-routes` and `ai-chat-proxy-routes`
  targets (the first after 3.5.2).
- New skill `add-mcp-server`: exposes the app's own data and actions as an MCP server, one stateless
  `/api/mcp` route whose tools forward the caller's own token to the data API.
- The AI Chat module is listed where the other opt-in modules are: `buildpad-reference`,
  `add-buildpad`, `add-microapp` and `add-microfrontend`. The Chocolate Factory reference of
  `create-service` points to it for a chat UI.

### Supabase projects

The Supabase steps, routes and guidance do not change. These files are new:

- `add-ai-chat/SKILL.md` (new-file): install the Buildpad UI AI Chat module (a chat with a
  Chocolate Factory agent) instead of hand-building a chat UI.
- `add-mcp-server/SKILL.md` (new-file): expose the app's own data and actions as an MCP server that
  forwards the caller's token.

These files change, each with its reason:

- `buildpad-reference/SKILL.md` (text): the Opt-in Modules table gains a row for the AI Chat module
  (`@buildpad/ui-chat`, CLI targets `ai-chat-routes` and `ai-chat-proxy-routes`) and its skill
  `add-ai-chat`.
- `add-buildpad/SKILL.md` (text): the Opt-in Modules list gains the AI Chat module's install
  commands (`add ai-chat-routes` for browser-direct, `add ai-chat-proxy-routes` for the server
  proxy), pointing to `add-ai-chat`.
- `add-microapp/SKILL.md` (text): Step 1's list of module skills gains `add-ai-chat` for an AI chat
  or assistant.
- `add-microfrontend/SKILL.md` (text): the table of domains that must use a module gains a row for an
  AI chat or assistant (`add-ai-chat`).
- `create-service/references/chocolate-factory.instructions.md` (text): a note before the
  hand-written chat example says to install the `ai-chat` module (`add-ai-chat`) for a chat UI
  instead of hand-rolling `ChocolateFactoryChat`, and that a browser call uses stateless mode and the
  project key, because Chocolate Factory's CORS headers expose no `X-Conversation-Id` and allow no
  `x-agent-key`; the rest is unchanged.

## v6.2.0

One Engine statement in the new skill was out of date. Install it with
`npx skills add buildpad-ai/skills#v6.2.0`. It stands only in text for Engine projects, so this is a
MINOR release.

- **`migrate-to-engine`, Part A step 7:** the migration tool now switches on, at cut-over, the
  items you rewrote as well as the items it copied. It finds a rewritten item by its kind and its
  name, so the step now says to keep each item's original name. It said before that rewritten items
  had to be switched on by hand.

## v6.1.0

One skill is added. Install it with `npx skills add buildpad-ai/skills#v6.1.0`. No existing
file changes, so this is a MINOR release.

- New skill `migrate-to-engine`: finishes moving a project from Supabase to the Buildpad Engine.
  Part A rewrites each hook, cron job and custom service that the move listed in
  `engine-plan/automation-to-review.json` for the Engine's JavaScript runtime: it explains each
  finding (`require`, `import`, `process`, `fetch`, timers, Node globals, the Supabase service),
  rewrites the body with the Engine's services (`services.env` for operator-exposed keys,
  `services.fetch` for allowed hosts, `services.items` for data), and creates it switched off in the
  Studio or with the Engine's MCP tools `extensions`, `cron` and `services`, to be switched on at
  cut-over. Part B is a checklist for the app's code: environment, password sign-in through a server
  route, data calls with `Authorization: Bearer`, files through the Engine's file routes and signed
  URLs, administrator code, schema and access rules, database functions, cross-origin settings,
  then build and tests. It also tells the agent to show the owner every copied permission rule
  whose dynamic variable resolved to `null` on Supabase and resolves on the Engine. Its references
  `automation-rewrites.instructions.md` and `app-code.instructions.md` hold the before-and-after
  code, for Engine projects only.

### Supabase projects

No existing file changes. This file is new:

- `migrate-to-engine/SKILL.md` (new-file): on a Supabase project it says that the skill applies
  after the move to the Buildpad Engine, points to the public guide, and stops.

## v6.0.0

One Engine statement was out of date. Install it with `npx skills add buildpad-ai/skills#v6.0.0`.
It is a MAJOR release, because three of the changed sentences stand in text that a Supabase
project's agent also reads (see **Supabase projects** below). No skill is added, removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

- **Cron jobs run on their schedule on an Engine project.** Every Engine project runs the Engine's
  scheduler next to its data API, so an active cron job fires at its scheduled time. The skills
  said that the scheduler does not run yet and that a job runs only when it is run by hand. The
  Engine statement ES-13n in [CONTRIBUTING](CONTRIBUTING.md) is retired, and every folder that
  carried it has ES-13m in its place, or no sentence where it only warned: `add-cron`,
  `add-mobile-app`, `create-cron`, `create-feature`, `daas-platform`, `hooks-extensions` and
  `idea-refine`. A job can still be run by hand at any time (`POST /api/cron/:id/run`, the MCP
  `cron` tool's `run_now`, or `services.cron.trigger`).

The change is recorded in `.kiro/specs/backend-aware-skills/design.md` (Engine-fact corrections,
25 October 2026, I1), and task 10.1 is done.

### Supabase projects

The Supabase steps, routes and guidance do not change. These files change because a sentence that
names an Engine project stands in text that both kinds of project read. Each change, with its
reason:

- `add-mobile-app/SKILL.md` (text): Rule 19 drops its last sentence, which said that on an Engine project a cron job runs only when run by hand; an Engine project now runs its scheduler. The Supabase guidance is unchanged.
- `create-feature/SKILL.md` (text): The Engine-project sentence about cron jobs (ES-13n, retired) now says that an active cron job fires at its scheduled time (ES-13m); the Supabase guidance is unchanged.
- `idea-refine/SKILL.md` (text): The cron row drops its note that an Engine project's cron jobs run only when run by hand, because an Engine project now runs its scheduler; it reads as it did in v1.0.0.

## v5.2.0

One Engine statement was wrong. Install it with `npx skills add buildpad-ai/skills#v5.2.0`. The
statement stands only in text for Engine projects, so this is a MINOR release.

- **The Engine's MCP `scope` tool has two actions.** Besides `assign_user_role`, it serves
  `create_config`, which registers a collection as tenanted: it takes the body of
  `POST /api/scope/collection-config` under `config_data`, with that route's checks, to an
  administrator only. Every Engine release has served it. The skills said that the tool only
  assigns a role. The Engine statement ES-9 in [CONTRIBUTING](CONTRIBUTING.md) is reworded, and
  every folder that carries it has the new text. `daas-platform` (the MCP tool table and the
  `scope` section of `daas-mcp-tools`, with a `create_config` example) and `create-rbac` say the
  same. The tool still reads and edits no scope type or item: those stay on the `/api/scope`
  routes.

The change is recorded in `.kiro/specs/backend-aware-skills/design.md` (Engine-fact corrections,
23 October 2026, H5).

### Supabase projects

No file that a Supabase project's agent reads changes.

## v5.1.0

The Organisation Platform connector's guide is now part of the skills. Install it with
`npx skills add buildpad-ai/skills#v5.1.0`. No existing file changes, so this is a MINOR release.

- `create-service/references/organization-platform.instructions.md` is new. It tells the agent how
  to integrate with the Organisation Platform once a project has connected it on the Buildpad
  Platform's Connectors page: the `@xtremax/organisation-platform` package first, the raw external
  API where the package does not apply, and the Automation > Role assignment (rules) screen in the
  app's admin domain. The agent finds it as it finds every connector's guide, by the provider key
  (`organization-platform`) in `get_project_detail`'s `connectors[]`.
- The file was written on the Buildpad Platform and shipped only in its vendored copy of the
  skills, so every sync of a release deleted it. Its text is unchanged.

### Supabase projects

No existing file changes. This file is new:

- `create-service/references/organization-platform.instructions.md` (new-file)

## v5.0.0

Two Engine statements were out of date. Install it with
`npx skills add buildpad-ai/skills#v5.0.0`.

This is a MAJOR release because four of the changed sentences stand in text that a Supabase
project's agent also reads (see **Supabase projects** below). No skill is added, removed or
renamed, and the "Establish the backend first" procedure stays at version 1.

- **The Engine's MCP server serves cron jobs, hooks, custom services and settings.** From Engine
  0.1.0-dev.4 it serves the tools `cron`, `services`, `extensions`, `cors-settings`,
  `smtp-settings` and `module_access_keys`, to an administrator only. The token in a project's MCP
  configuration is an administrator's, so the agent can use them. The skills said that there is no
  MCP tool for any of them. `add-cron`, `add-microapp`, `context-engineering`, `create-cron`,
  `create-rbac`, `create-service`, `daas-platform`, `grant-module-access` and `hooks-extensions`
  now name each tool, with its actions. The Studio and the REST routes stay, for an Engine older
  than 0.1.0-dev.4. There is still no MCP tool for the application log, for a file's content or
  for the utilities.
- **A browser can send `X-Tenant-Id` to the Engine.** From Engine 0.1.0-dev.3 the Engine allows
  that header from any origin, without cookies or credentials. The skills said that a browser
  cannot send it. The Engine statements ES-4 and ES-11 in [CONTRIBUTING](CONTRIBUTING.md) are
  reworded, and every folder that carries them has the new text. The recommendation does not
  change: the sign-in is made by the application's own server route, and a file shown in a browser
  is loaded through a signed URL. `add-buildpad`, `authentication-proxy`, `create-project` and
  `debugging-and-error-recovery` say the same.
- The agent still changes no cross-origin setting (ES-15). The skills name the `cors-settings`
  tool only to say so.
- `tools/repo-check` no longer refuses the `cron`, `services` and `extensions` MCP tools in Engine
  text (its `x-pp29-tool` patterns are removed). The shared contract `backend-contract.json` does
  not change.

The changes are recorded in `.kiro/specs/backend-aware-skills/design.md` (Engine-fact corrections,
23 October 2026), and tasks 10.4 and 10.5 are done.

### Supabase projects

The Supabase steps, routes and guidance do not change. These files change because a sentence that
names an Engine project stands in text that both kinds of project read. Each change, with its
reason:

- `authentication-proxy/SKILL.md` (text): The Engine-project sentences (ES-4) now say that a browser can send X-Tenant-Id to the Engine from another origin, without credentials, and that the sign-in still goes through the application's own server route; the Supabase routes are unchanged.
- `authentication-proxy/references/authentication-proxy.instructions.md` (text): The Engine-project cross-origin sentence now says that a browser may send X-Tenant-Id to the Engine, without credentials, and that the sign-in is still made by the app's own server route; the Supabase text is unchanged.
- `buildpad-reference/SKILL.md` (text): The Engine-project file sentence (ES-11) no longer says a browser cannot name the tenant; it says a file shown in a browser is loaded through a signed URL because an img element or a link sends no X-Tenant-Id. The Supabase text is unchanged.
- `context-engineering/SKILL.md` (text): The extensions line of the MCP tool tree drops its note that the Engine's MCP server has no extensions tool, which the Engine now serves to administrators; it reads as it did in v1.0.0.

## v4.0.0

The identity provider that the skills called **My Apps** is now named **XAppHub**. Install it with
`npx skills add buildpad-ai/skills#v4.0.0`.

This is a MAJOR release because the new name stands in text that a Supabase project's agent also
reads (see **Supabase projects** below). Only the display name changes. The steps for both kinds
of project do not change. No skill is added, removed or renamed, and the "Establish the backend
first" procedure stays at version 1.

- The skills, the agent personas, the checklists, the README and [CONTRIBUTING](CONTRIBUTING.md)
  now say XAppHub where they said My Apps.
- No identifier changes. The provider and the connector are still `my-apps`, the Buildpad CLI
  modules are still `external-oauth` and `external-oauth-engine`, and environment names, example
  code, folder names and URLs stay as they were. An application that already signs users in with
  My Apps keeps working, and you do not have to change it.
- `add-external-oauth`: the naming note says that XAppHub was formerly called My Apps, and that
  its connector and provider are still named `my-apps`. It still keeps XAppHub apart from
  Microsoft's "My Apps" portal. A request for "SSO via XAppHub" or "SSO via MyApps" (with no
  mention of Azure, Entra ID or Microsoft) goes to the XAppHub steps.
- The Engine statements ES-4, ES-5, ES-7 and ES-16 in [CONTRIBUTING](CONTRIBUTING.md) change only
  in the name, and every folder that carries them has the new text.
- Other text for Engine projects only, which now names XAppHub: `add-buildpad`, `add-i18n`,
  `agents/security-auditor.md`, `agents/test-engineer.md`, `create-api-route`, `create-project`,
  `create-rbac`, `create-tests`, `daas-platform`, `grant-module-access`, `manage-scope`,
  `references/module-access-checklist.md`, `references/security-checklist.md` and
  `security-and-hardening`.
- The README catalogue row of `add-external-oauth`, the README's note on what an Engine project
  lacks, and the `add-external-oauth` row of `tools/repo-check/skill-map.json` now name XAppHub.

The released sections of this file and the released change-file entries keep the name My Apps, as
they were written. The rename is recorded in `.kiro/specs/backend-aware-skills/design.md`
(Product rename, 22 October 2026).

### Supabase projects

The Supabase steps, routes and guidance do not change. These files change because a sentence
that names the identity provider stands in text that both kinds of project read. Each change,
with its reason:

- `add-external-oauth/SKILL.md` (description): The description names the identity provider product XAppHub (formerly My Apps); the provider id my-apps and what the Skill does are unchanged.
- `add-external-oauth/SKILL.md` (text): The identity provider product formerly called My Apps is now named XAppHub, and the naming note says so and keeps Microsoft's My Apps portal apart; the connector and provider id my-apps and the Supabase steps are unchanged.
- `add-users/SKILL.md` (text): Engine statement ES-7 names the identity provider product XAppHub (formerly My Apps); the Supabase steps are unchanged.
- `authentication-proxy/SKILL.md` (text): The Engine-project sentences, ES-4 and ES-5 among them, name the identity provider product XAppHub (formerly My Apps); the provider id my-apps, the Supabase routes and the external OAuth section are unchanged.
- `authentication-proxy/references/authentication-proxy.instructions.md` (text): The Engine-project sentences, ES-5 among them, name the identity provider product XAppHub (formerly My Apps); the Supabase text is unchanged.
- `create-feature/SKILL.md` (text): Engine statement ES-16 names the identity provider product XAppHub (formerly My Apps); the module names and the Supabase guidance are unchanged.
- `subagent-delegation/SKILL.md` (text): The Engine-project OAuth review names the identity provider product XAppHub (formerly My Apps); the Supabase routing is unchanged.

## v3.0.0

Engine projects can now sign users in with **My Apps**. Install it with
`npx skills add buildpad-ai/skills#v3.0.0`.

This is a MAJOR release because some of the changed sentences stand in text that a Supabase
project's agent also reads (see **Supabase projects** below). The steps for a Supabase project do
not change. No skill is added, removed or renamed, and the "Establish the backend first" procedure
stays at version 1.

- `add-external-oauth`: on an Engine project the skill no longer stops for every request. While
  the project's My Apps connector is connected, it adds My Apps sign-in. The application's server
  finishes the OpenID Connect authorization-code flow with My Apps (PKCE, `state`, and a nonce
  whose SHA-256 digest goes to My Apps), then signs in to the Engine with the Supabase client's
  `signInWithIdToken` (provider `my-apps`). The skill covers the connector check, the environment,
  the Buildpad CLI's `external-oauth-engine` module (`@buildpad/cli` 3.4.0 and later install it on
  an Engine project in place of `external-oauth`), the login button, accounts that hold no role
  yet (a pending-access page; an administrator gives the role), security and troubleshooting.
  Sign-in with any other provider is still not available on an Engine project, and the skill
  stops.
- The Engine statements ES-4, ES-5, ES-7 and ES-16 in [CONTRIBUTING](CONTRIBUTING.md) are reworded
  for My Apps sign-in, and every folder that carries them has the new text:
  - ES-4: My Apps sign-in also takes its tenant from `X-Tenant-Id`, sent by the application's own
    server route.
  - ES-5: My Apps sign-in works through the Supabase client; OAuth sign-in with any other provider
    does not. An account that holds no role is refused at password sign-in; after a My Apps
    sign-in the application ends that account's session. The code exchange that is not available
    is the Supabase client's.
  - ES-7: a user's first My Apps sign-in creates the account, with no role. An administrator still
    creates every user who signs in with a password, and gives every role.
  - ES-16: the OAuth routes that cannot be used are those of the CLI's `external-oauth` module.
    The routes of `external-oauth-engine` serve My Apps sign-in.
- Other text for Engine projects only, which now names My Apps sign-in where it said that an
  Engine project has no OAuth sign-in:
  - `add-buildpad`: a CLI that installs `external-oauth-engine` (check `installedLib` in
    `buildpad.json`) writes OAuth routes for My Apps sign-in.
  - `add-i18n`: `/auth/pending-access` is a public route when My Apps sign-in is installed; its
    callback lies under `/api/auth`.
  - `agents/security-auditor.md`: a sign-in flow that offers a provider other than My Apps is a
    finding, and a My Apps sign-in must keep the client secret on the server, compare `state`, use
    PKCE and send My Apps the digest of the nonce it gives the Engine.
  - `create-api-route`: My Apps sign-in has its own callback route, written by the CLI.
  - `create-project`: an OAuth callback route is a deliverable only when My Apps sign-in is asked
    for, and the Platform registers its redirect URLs when the My Apps connector is connected.
  - `references/security-checklist.md` and `security-and-hardening`: the checks name OAuth sign-in
    with any provider other than My Apps, and roles for the accounts My Apps sign-in creates.
- The README catalogue row of `add-external-oauth` and the README's list of what an Engine project
  lacks now name My Apps sign-in. In `tools/repo-check/skill-map.json`, `add-external-oauth` has
  both paths (plan `BP`).

These follow the Engine-fact corrections of 20 October 2026 (G1 to G4) in
`.kiro/specs/backend-aware-skills/design.md`.

### Supabase projects

The Supabase steps, routes and guidance do not change. These files change because an
Engine-project sentence, or a description, stands in text that both kinds of project read. Each
change, with its reason:

- `add-external-oauth/SKILL.md` (description): The description is true for both kinds of project: on an Engine project the Skill now adds My Apps sign-in through the Engine's ID-token sign-in, and stops for any other provider.
- `add-users/SKILL.md` (text): Engine statement ES-7 reworded: an administrator creates every user who signs in with a password, and a user's first My Apps sign-in creates an account without a role; the Supabase steps are unchanged.
- `authentication-proxy/SKILL.md` (text): The Engine-project sentences now say that My Apps sign-in is available there through the CLI's external-oauth-engine module and signInWithIdToken, and that every other OAuth provider is not (ES-4 and ES-5 reworded); the Supabase routes and the external OAuth section are unchanged.
- `authentication-proxy/references/authentication-proxy.instructions.md` (text): The Engine-project sentences now say that My Apps sign-in is available there, with its callback redirect, and that every other OAuth provider is not (ES-5 reworded); the Supabase text is unchanged.
- `create-feature/SKILL.md` (text): Engine statement ES-16 reworded: the OAuth routes that cannot be used on an Engine project are those of the external-oauth module, and the external-oauth-engine module's routes serve My Apps sign-in; the Supabase guidance is unchanged.
- `subagent-delegation/SKILL.md` (text): On an Engine project the OAuth review covers My Apps sign-in, the only OAuth sign-in there, instead of saying there is none; the Supabase routing is unchanged.

## v2.1.0

One skill is added, and two Engine-project texts are corrected. Install it with
`npx skills add buildpad-ai/skills#v2.1.0`.

- New skill `add-mobile-app`: wraps the deployed web app as an iOS and Android app with Capacitor
  in server-URL mode, and says when to use platform-managed mobile builds or an Expo mobile
  microapp. It holds for both kinds of project and has no step for one backend only.
- Text for Engine projects only:
  - `create-project/references/environment.instructions.md`: to check that the Engine serves the
    project, send `GET /api/server/info` with the header `X-Tenant-Id`. It answers `200` when the
    project's tenant is served, `403` when that tenant is not served yet or the id is wrong, and
    `503` when the Engine cannot read its tenants. `/api/health` says only that the Engine is up.
  - `debugging-and-error-recovery/SKILL.md`: a browser also blocks a call to the Engine that carries
    a header the Engine does not accept from another origin, such as `X-Tenant-Id`. Send that header
    only from the application's own server route.

  Both follow the Engine-fact corrections of 18 October 2026 (F1 and F2) in
  `.kiro/specs/backend-aware-skills/design.md`, which also record what changes for Engine projects
  when the Engine's approved specifications are implemented.

### Supabase projects

No existing file changes. The skill `add-mobile-app` is new, with these files:

- `add-mobile-app/SKILL.md` (new-file)
- `add-mobile-app/assets/android/MainActivity.java` (new-file)
- `add-mobile-app/assets/lib/apps/launch-url.ts` (new-file)
- `add-mobile-app/assets/lib/native/platform.ts` (new-file)
- `add-mobile-app/references/limitations.instructions.md` (new-file)
- `add-mobile-app/references/native-back-navigation.instructions.md` (new-file)
- `add-mobile-app/references/troubleshooting.instructions.md` (new-file)

## v2.0.0

The skills now serve **Engine projects** (backend: the Buildpad Engine) as well as **Supabase
projects**. Install it with `npx skills add buildpad-ai/skills#v2.0.0`.

- Each file whose steps differ by backend opens with the procedure "Establish the backend first"
  (version 1). The agent reads `.buildpad/project.json`, then `.buildpad/backend-answer.json`,
  then looks for a `supabase/` project folder, and otherwise asks the developer once. Then it
  follows only the parts for that backend.
- All 44 skills, personas and reference folders that mention the backend are converted. Where the
  Engine has no counterpart yet (external OAuth sign-in, database migrations, the micro-frontend
  skills), the skill says so and stops.
- New Engine-only reference files: `create-api-route/references/engine-api-routes.instructions.md`,
  `hooks-extensions/references/engine-hooks.instructions.md`,
  `hooks-extensions/references/engine-services-api.instructions.md`,
  `hooks-extensions/references/engine-utilities-api.instructions.md`,
  `manage-scope/references/engine-scope-management.instructions.md` and
  `manage-scope/references/engine-scope-permissions.instructions.md`.
- New repository check (`tools/repo-check/`, see [CONTRIBUTING](CONTRIBUTING.md)). It runs in CI
  on every pull request and on every tag push.
- `add-microfrontend` and `add-microfrontend-zones` now install with the skills CLI. Their
  front matter did not parse as YAML, so the CLI skipped them.

No skill is added, removed or renamed.

### Supabase projects

Supabase projects get the same steps as in `v1.0.0`, with two kinds of change. First, the
"Establish the backend first" procedure is added at the top of 75 files. On a Supabase project it
finds the backend and then follows the Supabase parts, which are the `v1.0.0` text. Second, the
changes below, each with its reason:

- `add-external-oauth/SKILL.md` (description): The description names the kind of project: it says the Skill is for Supabase projects only and stops on an Engine project, where OAuth sign-in is not available.
- `add-microfrontend-zones/SKILL.md` (description): The description now says the skill is for Supabase projects only for now and not yet available on an Engine project.
- `add-microfrontend-zones/SKILL.md` (text): The front-matter description and argument-hint are now quoted, so the front matter parses as YAML; the values are unchanged. At v1.0.0 the unquoted argument-hint did not parse, and the skills CLI skipped the skill on install.
- `add-microfrontend/SKILL.md` (description): The description now says the skill is for Supabase projects only for now and not yet available on an Engine project.
- `add-multitenancy/SKILL.md` (text): Engine-project sentences added: the project is one tenant with every scope below its tenant node (ES-9), and the scope column's foreign key to daas_scope_items(uri_path); the delegation to manage-scope is unchanged.
- `add-multitenancy/references/multitenancy.instructions.md` (text): The same Engine-project sentences added, and the listed manage-scope references named as a Supabase project's, since manage-scope's SKILL.md names the references for each kind of project.
- `add-users/SKILL.md` (text): Reworded so every statement is true for both kinds of project: the cross-origin setup is qualified as a Supabase-project step, and Engine-project sentences on static tokens, cross-origin and creating users with a role in the tenant are added; the Supabase steps are unchanged.
- `agents/security-auditor.md` (description): The description now names access rules in a way true for both kinds of project (RLS on a Supabase project) and says the persona serves either kind.
- `authentication-proxy/SKILL.md` (text): Reworded so every statement is true for both kinds of project: the OAuth routes and the external OAuth section are qualified as Supabase-project only, and the Engine-project address, sign-in, tenant, token and multi-factor sentences (ES-1, ES-2, ES-4, ES-5, ES-6) are added; the Supabase steps are unchanged.
- `authentication-proxy/references/authentication-proxy.instructions.md` (text): Reworded so every statement is true for both kinds of project: the diagram and the environment block are named as a Supabase project's, and the Engine-project address, cross-origin, sign-in and environment sentences (ES-1, ES-3, ES-5) are added with an Engine environment block; the Supabase steps are unchanged.
- `buildpad-reference/SKILL.md` (text): Sentences added so the file is true for both kinds of project: where an Engine project serves file content and how a browser shows a file there (ES-11), and that the Engine answers a delete with 204 and no body; the Supabase guidance is unchanged.
- `buildpad-reference/references/react-components.instructions.md` (text): The DaaSProvider examples take the address from NEXT_PUBLIC_BUILDPAD_DAAS_URL instead of a sample host, and the token rule is stated for both kinds of project (a static token on a Supabase project, a signed-in user's access token on an Engine project, ES-2).
- `buildpad-steering-custom/SKILL.md` (text): The skill carries the Gate and now records in custom steering the backend the Gate established, never inferred from dependency or variable names; the templates and rules are unchanged.
- `buildpad-steering/SKILL.md` (text): The skill carries the Gate, and bootstrap's tech analysis now records the backend the Gate established, never inferred from dependency or variable names; the templates and rules are unchanged.
- `context-engineering/SKILL.md` (text): Qualified so each line is true for both kinds of project: the architecture, the MCP server (the Engine's has no extensions tool) and the environment file name the Engine project's one address for data and sign-in; the Supabase guidance is unchanged.
- `create-api-route/SKILL.md` (description): The description names both kinds of project: on an Engine project the Skill writes routes that forward the signed-in user's session to the Engine, and on a Supabase project the Supabase auth routes it wrote before.
- `create-collection/SKILL.md` (description): The description says "with its schema" instead of "with database migration", so it is true for both kinds of project.
- `create-feature/SKILL.md` (text): Qualified sentences added so the planning guidance is true for both kinds of project: scopes sit below the project's tenant on an Engine project (ES-9), the server-side module-access check goes through /api/permissions/me there (ES-16), and a cron job's body and schedule there follow the Engine's runtime (ES-10, ES-13n); the Supabase guidance is unchanged.
- `create-feature/references/vform-usage.instructions.md` (text): Names where the collection schema is stored on each kind of project (the DaaS, or the Engine).
- `create-form-builder/SKILL.md` (text): Qualified so each statement is true for both kinds of project: the cross-origin setup is a Supabase-project step (an Engine project needs none, ES-15), create-migration is named for Supabase projects only, and the Engine's list cap of 1000 and 204 delete answer are stated; the Supabase steps are unchanged.
- `create-form-builder/references/form-builder.instructions.md` (text): Scope wording: per-scope overrides instead of per-tenant, and on an Engine project permission presets are not applied, so the scope comes from the create-time default.
- `create-migration/SKILL.md` (description): The description names the kind of project: it says the Skill is for Supabase projects only, and that on an Engine project it writes no file, stops, and names the skills that change structure and access there.
- `create-project/SKILL.md` (description): The description now says the skill initializes a Buildpad application on the Buildpad Engine or on Supabase, instead of naming Supabase only.
- `create-tests/SKILL.md` (description): The description now names RLS tests as a Supabase-project case, so it holds for Engine and Supabase projects alike.
- `daas-platform/SKILL.md` (description): The front-matter description now names both kinds of project (Engine projects and Supabase projects) instead of describing a Supabase integration only.
- `idea-refine/SKILL.md` (text): The stack is named as Next.js and the project's Buildpad backend (DaaS and Supabase, or the Buildpad Engine), and the cron and scope rows say how they differ on an Engine project.
- `incremental-implementation/SKILL.md` (text): The first data slice defines the collection through create-collection, which writes a migration on a Supabase project and calls the Engine on an Engine project, instead of naming a migration.
- `performance-optimization/SKILL.md` (text): Engine-project sentences added: a field is indexed through schema.add_index when it is created, deep is ignored, and limit is capped at 1000; the Supabase guidance is unchanged.
- `planning-and-task-breakdown/SKILL.md` (text): The data tasks define the collection through create-collection (a migration on a Supabase project, the Engine's API on an Engine project) instead of naming a migration file path, and the access criterion names RLS for Supabase projects and roles, policies and permissions for Engine projects.
- `relational-permissions/SKILL.md` (removed-link): The link to RELATIONAL_PERMISSIONS.md under References pointed outside this repository and resolved in no install, so it is removed.
- `review-code/SKILL.md` (text): Qualified so each check holds for both kinds of project: on an Engine project any service-role key reference and any Supabase client call other than sign-in are findings, and the proxy and backend-first checks name the Engine's counterparts; the Supabase checks are unchanged.
- `spec-driven-development/SKILL.md` (text): The scope item says that on an Engine project the hierarchy begins beneath the project's tenant node; the Supabase guidance is unchanged.
- `subagent-delegation/SKILL.md` (text): Qualified for both kinds of project: RLS is named as a Supabase project's access rule, OAuth review as a Supabase-project check (OAuth sign-in is not available on an Engine project), and strict ordering covers collection definitions as well as migrations.

Read through by Rudy on 17 October 2026, on the candidate commit `a8ce84d`.

## v1.0.0

The Baseline_Revision: the last revision of `main` before the skills learned to serve Engine
projects (commit `7ed910f`). It is the skills exactly as Supabase projects used them until then.
Stay on it with `npx skills add buildpad-ai/skills#v1.0.0`.
