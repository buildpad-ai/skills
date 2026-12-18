---
name: create-form-builder
description: Scaffold and use the Buildpad Dynamic Form Builder — a visual drag-and-drop authoring UI (FormBuilder) plus a runtime renderer (DynamicForm) layered on CollectionForm/VForm. An admin arranges a collection's fields into sections, sets width/required/readonly/hidden, and authors conditional logic, saving a reusable FormDefinition into an fb_definitions collection (the schema is never mutated). Use when the user says form builder, build a form, dynamic form, form designer, visual form editor, conditional form, or wants end users to design forms.
argument-hint: "[target collection] [--cwd path/to/project]"
---

# Create with the Dynamic Form Builder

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

<!-- buildpad-backend: engine -->
On an Engine project with Customer_Tenants each customer of the application is a tenant of its own, and the project's tenant is the Blueprint every customer is copied from. Establish the tenancy mode as the `add-multitenancy` skill says: from the field `tenancy` of `.buildpad/project.json`, else from `.buildpad/tenancy-answer.json`. In the mode `customer-tenants` that skill's guide `engine-customer-tenants` replaces what ES-3, ES-4, ES-5, ES-7 and ES-9 say about the project's tenant; in the mode `scope` they hold as written.

On an Engine project with Customer_Tenants collections, fields, relations, roles, policies, permissions, workflows, cron jobs, hooks and custom services are built in the Blueprint, through the project's MCP token or an administrator's session bound there, never in a customer's tenant. A customer receives them once, when it is created from the Blueprint. Releases are not available yet, so a change made in the Blueprint later reaches no customer that already exists: tell the developer so before changing anything a customer already holds.

In the mode `customer-tenants` a form definition is a row: a form every customer needs is created in each customer.

<!-- /buildpad-backend -->
A ready-made `/forms` experience: a **visual form builder** plus a **runtime renderer** on top of the schema-driven [`CollectionForm`/`VForm`](../create-feature/references/vform-usage.instructions.md) runtime. An admin arranges a collection's fields into ordered sections, sets width / required / readonly / hidden, and authors conditional logic, then saves the result as a reusable, named **form definition**. Definitions are stored as items in an ordinary collection and merged onto the live schema at render time via `buildFieldsFromDefinition` — **the schema is never mutated**.

This is a two-step workflow: **author** a definition with `FormBuilder`, then **fill** it with `DynamicForm`. That is why this is a `create-*` workflow skill, not just a component install.

## Relationship to VForm (do not confuse)

- `@buildpad/ui-forms` (**this** — plural) = the Form Builder module.
- `@buildpad/ui-form` (singular) = the low-level `VForm` runtime the builder wraps.

The builder emits fields consumed by `CollectionForm` → `VForm`. Do **not** re-implement VForm's controlled-component pattern here — the runtime handles state and submission. See [vform-usage](../create-feature/references/vform-usage.instructions.md) for the substrate.

## Prerequisite: the definitions collection

Definitions are persisted as items in a single collection (default **`fb_definitions`**, overridable via `formsCollection`). It is an ordinary user collection — **not** a `daas_`-prefixed system collection — and must exist before the builder can save:

| field | type | notes |
| ------------------- | ----------------- | ------------------------------------------------------------------ |
| `id`                | uuid (PK)         | auto |
| `name`              | string            | form name |
| `target_collection` | string            | collection the form targets |
| `key`               | string (nullable) | optional discriminator so multiple forms can share one collection (e.g. per issue type) |
| `definition`        | json              | the `FormDefinition` body |

If the collection is missing, the list and builder render a **`FormsEmptyState`** hint instead of failing. With DaaS **schema rights** that hint offers a one-click **Create collection** action. Use [create-collection](../create-collection/SKILL.md) to provision it explicitly if you prefer, on either kind of project; on a Supabase project [create-migration](../create-migration/SKILL.md) also works (an Engine project has no migrations).

> Authoring (arranging existing fields) needs only item `create`/`update`/`read` on the definitions collection plus `read` on the target collection's schema — **not** admin/DDL rights. Only *provisioning* (creating a collection or a new real column) needs schema rights.

## Installation

The Forms module is **opt-in** — it is not part of `bootstrap`.

```bash
# 1. Add the builder + renderer + /forms pages + useFormDefinitions hook
npx @buildpad/cli@latest add form-builder forms-routes --cwd /path/to/project

# 2. Add the DaaS proxy routes it needs (if not already present)
npx @buildpad/cli@latest add api-routes --cwd /path/to/project
```

> The docs use the shorthand `buildpad add form-builder forms-routes`; the `npx @buildpad/cli@latest add …` form is the equivalent no-install invocation used across these skills.

> **If the CLI command fails, `@buildpad/cli` IS published to npm** — verify with `npm view @buildpad/cli version` before assuming otherwise or reaching for a local clone. The CLI fetches its registry from `raw.githubusercontent.com`, so confirm the environment can reach **both** npm and the GitHub raw CDN. A local clone is only needed for CLI development, never to consume components.

The module must render under the authenticated layout (`app/[lang]/(authenticated)/` with a `DaaSProviderWrapper`) so `DaaSProvider` header injection (the signed-in user's session token) is in scope — the hooks call `/api/items/*` (and, when provisioning in **proxy** mode, `/api/fields/*` and `/api/collections/*`).

> **On a Supabase project, DaaS CORS must be configured first.** `DynamicForm` (via `CollectionForm`) fetches `/users/me`, `/permissions/me`, and item endpoints from the browser with `credentials: 'include'`. DaaS's default `cors_origins: ["*"]` is **incompatible** with credentialed requests — the browser blocks every preflight (`Access-Control-Allow-Origin header must not be the wildcard '*'`). Set explicit origins first (see [daas-platform](../daas-platform/SKILL.md) "CORS must use explicit origins" — Bugs 17+25 — and [debugging-and-error-recovery](../debugging-and-error-recovery/SKILL.md)). This is not form-builder-specific: it affects every authenticated Buildpad component.
>
> **On an Engine project there is nothing to configure.** On an Engine project the data API accepts requests from any origin and never with cookies, as the project is provisioned. Change no cross-origin setting, and do not add the application's origin anywhere.

## The Routes

```
app/forms/
├── page.tsx            # /forms          — list of saved definitions
├── new/page.tsx        # /forms/new      — create (auto-create or bind existing)
├── [id]/page.tsx       # /forms/[id]     — the FormBuilder editor
└── [id]/fill/page.tsx  # /forms/[id]/fill — render with DynamicForm to create an item
```

## Step 1 — Author with `FormBuilder`

```tsx
// app/forms/new/page.tsx
import { FormBuilder } from "@/components/ui/form-builder";

// Start from scratch — auto-create a full fb_ collection on save (needs schema rights):
<FormBuilder onSaved={(def) => router.push(`/forms/${def.id}`)} />

// Bind to an existing collection (hybrid storage):
<FormBuilder targetCollection="issues" onSaved={(def) => router.push(`/forms/${def.id}`)} />
```

```tsx
// app/forms/[id]/page.tsx — edit an existing definition (target comes from the definition)
<FormBuilder definitionId={id} />
```

| Prop | Type | Purpose |
| ------------------ | -------------------------------- | ------------------------------------------------------------------------------------ |
| `targetCollection` | `string`                         | Required when creating a *bound* form; omit when editing or "start from scratch"       |
| `definitionId`     | `string \| number`               | Edit an existing definition                                                          |
| `formsCollection`  | `string` (default `fb_definitions`) | Definitions collection name                                                       |
| `onSaved`          | `(def: FormDefinition) => void`  | Called after a successful save with the persisted definition                          |

The **Build** tab is a three-pane workspace — field-type palette (+ **Add extra field** + existing collection fields) on the left, the section canvas in the middle, a per-field settings panel (width / required / hidden / conditions) on the right — plus a **Preview** tab that renders the in-progress form live.

## Step 2 — Fill with `DynamicForm`

```tsx
// app/forms/[id]/fill/page.tsx
"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/ui/form-builder";

export default function FillFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  return (
    <DynamicForm
      definitionId={id}
      onSuccess={() => router.push("/forms")}
      onCancel={() => router.push("/forms")}
    />
  );
}
```

| Prop | Type | Default | Purpose |
| ------------------- | ----------------------------- | --------------- | ---------------------------------------------------------- |
| `definitionId`      | `string \| number`            | — (required)    | The saved definition to render                             |
| `formsCollection`   | `string`                      | `fb_definitions`| Definitions collection name                                |
| `itemId`            | `string \| number`            | —               | Provide to switch the form to **edit** mode                |
| `onSuccess`         | `(data?) => void`             | —               | Called after a successful create/update                    |
| `onCancel`          | `() => void`                  | —               | Called on cancel                                           |
| `scopeField`        | `string`                      | `'resource_uri'`| Target-collection field holding the scope URI (multi-tenant) |
| `injectActiveScope` | `boolean`                     | `true`          | Inject the active scope URI as a create-time default       |

## The List View & Empty State

```tsx
// app/forms/page.tsx
import { FormsEmptyState, type FormDefinition } from "@/components/ui/form-builder";
import { useFormDefinitions } from "@/lib/buildpad/hooks";

const { list } = useFormDefinitions();
// list().then(setDefinitions).catch(...) — render FormsEmptyState on error/missing collection
```

## Data Model & Hook (quick reference)

- **Hook** `useFormDefinitions()` from `@/lib/buildpad/hooks` → `list`, `get`, `create`, `update`, `remove`, `resolveScreen` (the API keeps the legacy *screen* name for a resolved definition), plus `loading`/`error`. `DEFAULT_FORMS_COLLECTION = 'fb_definitions'`.
- **On an Engine project** a list request returns at most 1000 items (`limit` is capped at 1000), and `remove` is answered `204 No Content` with no body.
- **Types** `FormDefinition`, `FormSection`, `FormFieldConfig` are re-exported from the component barrel `@/components/ui/form-builder` (as used in the list-view example above). `FieldCondition` is the exception — it is deliberately **not** re-exported from the barrel, so import it from `@/lib/buildpad/types`.

For the full data model, conditions cookbook, storage strategies, and multi-tenant scope behaviour, read **[references/form-builder.instructions.md](references/form-builder.instructions.md)**.

## Versions, Drafts, Print View and Permission by State

These features are opt-in, and a form that was never published renders from `fb_definitions` as
before. They need a `@buildpad/ui-forms` release that exports `FormVersionsPanel`,
`FormPrintView` and `StatePermissionsEditor`. If the installed components do not export them,
tell the developer to update the forms module, and stop.

- **Collections:** `fb_form_versions` (`id`, `form`, `form_key`, `version` integer,
  `effective_date` timestamp, `definition` json, `note`, `date_created`, `user_created`) and
  `fb_submission_drafts` (`id`, `form_key`, `form_version`, `data` json, `user_created`,
  `date_updated`). Add `fb_form_key` and `fb_form_version` to the target collection so each
  submission records the version it was filled on.
  Create a unique index on `fb_form_versions` (`form_key`, `version`) so two publishes at
  once cannot take the same number.
- **Publish:** the builder's Publish button, or `useFormVersions().publish({ draft, schema,
  note, effectiveDate })`. It freezes the draft as the next version, and it is refused with
  `FormPublishRefusedError` when a column-stored field is missing or has changed type.
- **Render:** `<DynamicForm definitionId={id} version="current" enableDrafts />` for new
  submissions (`version={3}` or `"draft"` also work). An existing submission renders with the
  version it was stamped with.
- **Read-only and print:** `<DynamicForm definitionId={id} itemId={itemId} readOnly />` or
  `<FormPrintView definitionId={id} itemId={itemId} />`.
- **Permission by state:** `StatePermissionsEditor` (the builder's permissions tab) maps workflow
  state × policy to view or edit. On publish, it writes status-filtered `read` and `update` rules
  through `/api/permissions`. It updates only the rules it wrote itself, and reports a
  hand-written rule as a conflict. Each cell also has a records scope: `all` (default), `own`
  (records the user created, `user_created = $CURRENT_USER`) or `team` (the record's
  `team_field` equals the user's `user_team_field`, both set on the form's workflow binding). A
  scoped cell's rule is `{ _and: [{ status: { _in } }, <scope filter>] }`; a `team` cell with no
  `team_field` grants nothing.
- **Edit by rights:** `<DynamicForm itemId={itemId} access="auto" />` disables the fields the user
  may not write and hides those they may not read. The check only ever narrows: anything it
  cannot evaluate gives read-only.
- **Form elements:** the field `kind`s `decimal`, `email`, `phone`, `repeater`, `instruction`
  and `divider` need no new column (`createFormElement(kind, field, { label })` from
  `@/lib/buildpad/utils`). An `email` or `phone` element carries its format check as its
  `validation` rule (`emailValidationRule(field)`, `phoneValidationRule(field, pattern)`; pass
  `E164_PHONE_PATTERN` for strict international numbers).
- **File limits:** a file field's `file_limits` (`accept` such as `image/*,.pdf`, `max_size` in
  bytes, `max_files`) is checked before anything is uploaded (`checkFileLimits`). Publishing a
  form version writes the builder's limits onto the file field's own options
  (`withFieldFileLimits`: `file_limits` plus the browser spelling `accept`, `maxSize`,
  `maxFiles`; other options kept; a field with no builder limits keeps its own), so every writer
  meets them, not only the form. Who may open the file follows the permission on the submission.
- **Standard submission collection:** create it with `submissionCollectionSpec()` (default
  `fb_submissions`: `fb_form_key`, `fb_form_version`, `submitter`, `submitting_org`,
  `submitted_at`, `priority`, `status`, `parent_collection`, `parent_id`, and one JSON column
  `extras`), with `formVersionsCollectionSpec()` and `submissionDraftsCollectionSpec()`, or let
  `ensureFormCollections` create the missing ones. Several forms share one submission
  collection; `fb_form_key` tells them apart.

<!-- buildpad-backend: engine -->
On an Engine project, give `access="auto"` the Engine's own decision for the record:
`GET /api/permissions/me/:collection/:id` applies exactly the checks that the write will apply,
including the row filter that permission by state writes.

```tsx
<DynamicForm
  definitionId={definitionId}
  itemId={caseId}
  access="auto"
  resolveItemRights={async ({ collection, itemId }) => {
    const res = await fetch(`/api/permissions/me/${collection}/${itemId}`);
    if (!res.ok) return { view: false, edit: false };
    const { data } = await res.json();
    return { view: data.read.access, edit: data.update.access, fields: data.fields };
  }}
/>
```

The answer's `version` is the record's version. To refuse a save that would overwrite someone
else's change, send it as `If-Match` on `PATCH /api/items/:collection/:id`: a stale version is
refused with 409 `VERSION_CONFLICT`.

**Server-side checks are opt-in.** None of these changes an existing project until you turn it
on; turn each on where the form needs it, and say so to the developer.

- **`enforce_field_validation: true`** on the submission collection's meta (Studio: the
  collection's "Enforce field validation on the server" switch; not on `fb_submission_drafts`:
  drafts are partly filled on purpose). The Engine then checks each field's `required` and
  `validation`, the column type (2.5 into an integer is refused), length, choices, and the form
  version's own element checks (email, phone, patterns) on the JSON `extras`, against the version
  the submission is stamped with. It refuses with 400 `FIELD_VALIDATION_FAILED`: the top message
  names the fields (`Validation failed for email, phone: …`) and `extensions.fields[]` holds
  `{ field, rule, message }`. Show them next to their fields with `fieldValidationErrors(err)`
  (DynamicForm does this). The shared `fb_submissions` can keep it on: a form key with no
  published version is checked against the collection's rules only.
- **`file_limits`** in a file or files field's options
  (`PATCH /api/fields/:collection/:field` with
  `{ "meta": { "options": { "file_limits": { "accept": ".pdf,image/*", "max_size": 1048576, "max_files": 2 } } } }`).
  The files interface checks them before uploading, and the Engine refuses an item write that
  would attach a file outside them (400 `FIELD_VALIDATION_FAILED`, rule `file_size`, `file_type`
  or `file_count`), administrators included.
- **`file_access: "record"`** in the same options: a non-administrator then reads an attached
  file (on `/api/files`, the asset, signed URLs and `?fields=<field>.daas_files_id.*`) when they
  uploaded it or may read a record it is attached to, whatever their `daas_files` rule says. They
  still need some `read` permission on `daas_files`. Without it, files follow the `daas_files`
  rule as before.
- **Junction of a files field.** `CollectionForm` and the files interface find the junction from
  `/api/relations`, so any junction name works. To pin it, set the field options
  `junction_collection`, `junction_field_current` and `junction_field_related`. "Add existing"
  with `libraryScope: "related"` needs an Engine whose `GET /api/files` accepts `_or` and `_in`
  (a 400 there means the Engine is too old).

**Stock components for the rest of the case screen** (add each with `npx @buildpad/cli add <name>`;
do not hand-write a substitute):

- **API integration groups:** `DynamicForm` renders them and sends the form key as `form`; on a
  hand-placed `ApiIntegrationGroup` pass `formKey`. The Engine runs the service only when it is in
  a published version of that form (else 403 `FORM_ACTION_NOT_ON_FORM`), so two forms on one
  collection cannot call each other's services. A service's `{ "$error": { "message", "field" } }`
  is shown under that field.
- **`revision-history`** (`<RevisionHistory collection={c} itemId={id} />`): the record's change
  history from `/api/revisions`.
- **`export-button`** (`<ExportButton collection={c} fields={[...]} filter={...} formats={['csv','json']} />`):
  `POST /api/utils/export/:collection` with the user's own read rights; the Engine writes an
  `export` activity entry, and only the requester (and administrators) can read the file.
- **`config-transfer`** (`<ConfigTransferPanel />`): the project's configuration revisions
  (publish, download), import, dry run with the change plan and conflicts, apply, and import
  state, over `/api/config-transfer`. Put it on an admin-only page; Studio has no such screen.
  Publishing and reading revisions need the project administrator or the module access key
  `config:transfer`; import, dry run and apply need the project administrator. Each is an
  activity entry (`collection` `daas_config_transfer`). A dry run's `local_object` conflicts
  (an object of the import that this project already holds under another id, such as a
  re-import of the project's own revision) get a per-object choice in the panel: adopt the
  existing object (the dry run's `id_map_proposals`) or create a new one. The panel sends the
  choices to `POST /api/config-transfer/id-map` and repeats the dry run.
- **Reading history and the audit trail:** add the module access key `audit:read` to the
  officer's policy (`{ "module_access": { "audit:read": true } }`) rather than hand-written
  `read` grants on `daas_revisions` and `daas_activity`. It reads the history of records the user
  may read, and activity of collections they may read (without IP and user agent), plus the
  `daas_config_transfer` entries.

**Publishing permission by state.** On the Engine, publish the state rules and the new
`fb_form_versions` row together with
`POST /api/permissions/sets/form:<form key>/apply` (`{ rules, item, dry_run }`, administrators
only): one transaction replaces every rule of the set and creates the version, and any failure
leaves both unchanged. Do not write these rules one by one through `/api/permissions`. The rule
shapes, the dry run and the answer are in
[Engine workflow operations](../create-workflow/references/engine-workflow-operations.instructions.md#permission-by-state-published-as-one-unit).

On an Engine project forms also offer searchable fields (one indexed column with the same key in
every form, `fb_searchable_fields`), search across submission collections
(`POST /api/search/items`), parent and child forms (an `immutable` parent field), API integration
fields that call a `form_action` custom service (`POST /api/form-actions/:service_name`), and
carrying the `fb_*` configuration rows in revisions (`config_collection`). Each is in
[Engine form integrations](references/engine-form-integrations.instructions.md).

The workflow side (commands, remark, inbox) is in the
[create-workflow](../create-workflow/SKILL.md) skill.
<!-- /buildpad-backend -->
## See It Live

Forms Storybook (port 6010): `pnpm --filter @buildpad/ui-forms storybook`. The `FormBuilder (DaaS)` story connects to a real DaaS instance via the storybook-host proxy.

## Related

- [create-collection](../create-collection/SKILL.md) — provision the `fb_definitions` or target collections (on either kind of project).
- [create-feature/vform-usage](../create-feature/references/vform-usage.instructions.md) — the VForm runtime the builder wraps.
- [buildpad-reference](../buildpad-reference/SKILL.md) — full component catalog.
