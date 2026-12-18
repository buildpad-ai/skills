---
name: Engine Form Integrations
description: Engine projects only — searchable fields on a shared submission collection, structured search across submission collections, parent and child forms, API integration fields with a form_action custom service, and carrying form configuration rows in revisions.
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

# Engine Form Integrations

Five opt-in features for forms on an Engine project. Each needs an Engine and a
`@buildpad/ui-forms` release that serve it: if a route answers 404 `ROUTE_NOT_FOUND`, or the
installed forms module does not export the helper named here, tell the developer to update the
Engine or the forms module, and stop. Do not build a substitute.

## Searchable fields (one column, the same key in every form)

A searchable field is a column of the shared submission collection that every form binds by the
same key, so a value such as `uen` can be filtered, sorted and indexed across all forms.

- **Config collection `fb_searchable_fields`:** `key` (unique, `^[a-z][a-z0-9_]{0,62}$`),
  `label`, `type` (`string`, `text`, `integer`, `decimal`, `date`, `datetime`, `boolean` or
  `uuid`), `collection` (the shared submission collection), `status` (`active` or `retired`) and
  `sort`.
- **Create:** an administrator calls `createSearchableField` from the forms module. It writes the
  row and adds the column with an index to the submission collection through
  `POST /api/fields/:collection`, and sets the field's meta `type_locked: true`. Do not add the
  column by hand: a column without the row is not offered in the designer.
- **Type is fixed:** the Engine refuses a type change of a field whose meta has
  `type_locked: true` with 409 `FIELD_TYPE_LOCKED`. To change a type, retire the field and create
  one with a new key.
- **Retire:** `retireSearchableField` sets `status` to `retired`. The designer no longer offers it;
  the column and its values stay.
- **Designer:** the palette's "Searchable fields" group lists the active rows. A placed one binds
  the form field to the column (`searchable: '<key>'` in the definition); its value is stored in
  the column only, never in the form's JSON column.

## Search across forms

`POST /api/search/items` reads several submission collections at once, each with the caller's
own item permissions (row filter, field list and permission-by-state rules):

```json
{
  "sources": ["sg_grant_applications", "sg_license_renewals"],
  "filter": { "uen": { "_eq": "201912345K" } },
  "fields": ["uen", "status", "submitted_at"],
  "sort": ["-submitted_at"],
  "limit": 50,
  "offset": 0
}
```

- `sources`: 1 to 16 collections. `filter` and `fields` may name only columns present in every
  source, so search on searchable fields. `limit` is at most 200.
- Answer: `{ "data": [ { "source", "id", ...fields } ], "meta": { "total", "skipped": [] } }`.
  A source the caller cannot read is left out and named in `meta.skipped`; a field the caller may
  not read in a source is `null` in that source's rows. Show `skipped` to the user rather than
  hiding it.
- Call it from the application's server route with the user's access token, never with an
  administrator token: the answer is only as narrow as the caller's rights.

## Parent and child forms

A child form's submissions point at a parent record through a many-to-one field (default
`parent`) whose meta has `immutable: true`. The Engine accepts the value on create and refuses any
update that changes it with 400 `FIELD_IMMUTABLE`, administrators too.

- Designer: the form's "Parent link" option stores `parent_link: { collection, field?,
  child_collections? }` in the definition.
- Create the child from the parent's page with the parent pre-filled (the forms module's
  `parentDefaults`). Never offer a way to change it later.
- "Related forms" on the parent lists children with `GET /api/items/:child?filter[parent][_eq]=<id>`
  for one child collection, or `POST /api/search/items` with all of `child_collections` as
  `sources` and `{ "parent": { "_eq": "<id>" } }` as `filter`.

## API integration field and a form action service

An API integration group is a set of child fields and a button. The button sends the current form
values to a server-side custom service and writes back the returned keys that match the group's
child field keys. It is never called automatically; on an error the fields stay as they were and
the error is shown.

- Route: `POST /api/form-actions/:service_name` with
  `{ "collection", "form"?, "values": {...}, "item_id"? }`. Answer: 200 `{ "values": {...} }`.
- Use the stock `ApiIntegrationGroup` (rendered by `DynamicForm`, which passes the form key; on a
  hand-placed group pass `formKey`). Its service name is a picker of the active `form_action`
  services.
- Bound to its form: once the project has `fb_form_versions`, the service must be in the
  `api_groups` of a published version whose `target_collection` is `collection` (and whose form
  key is `form`, when sent); otherwise 403 `FORM_ACTION_NOT_ON_FORM`. So two forms on one
  collection cannot call each other's services.
- To refuse with a message for the user, the service returns
  `{ "$error": { "message": "Enter a valid UEN", "field": "uen" } }` (or `{ "$error": "text" }`):
  422 `FORM_ACTION_REJECTED`, shown under that field. A throw stays a generic 502.
- The Engine runs the service only when it is active and its top-level `form_action` field is `true`
  (the Studio's "Form action" switch, or `PATCH /api/services/:id` with `{ "form_action": true }` — not inside `meta`); otherwise 404 `FORM_ACTION_NOT_FOUND`. A failure or a
  timeout answers 502 `FORM_ACTION_FAILED` with a safe message.
- Write the service with the `create-service` skill. It must export `call(values, ctx)`, where
  `ctx` is `{ user, collection, item_id }`; `context.services.items` runs with the caller's rights.
  Keep credentials in the service's environment (`context.env`): they never reach the browser.

```js
return {
  async call(values, ctx) {
    const res = await context.services.fetch(
      context.env.REGISTRY_URL + '?uen=' + encodeURIComponent(values.uen),
      { headers: { Authorization: 'Bearer ' + context.env.REGISTRY_TOKEN } },
    );
    if (!res.ok) throw new Error('Registry lookup failed');
    const body = await res.json();
    return { company_name: body.name, registered_address: body.address };
  },
};
```

Return only the keys the form should fill. Validate the input: `values` comes from the browser.

## Carry form configuration in revisions

A collection whose meta has `config_collection: true` and a `config_key` travels with its rows in
the revision document (the release tools that move a project's configuration from one environment
to the next). Import adds a missing row, leaves an identical one and refuses a row whose key exists
with other content as a `CONFLICT`. Re-importing the same revision changes nothing.

Mark the form builder's config collections (the Studio's "Configuration collection" setting, or
`PATCH /api/collections/:collection` with the meta):

| Collection | `config_key` |
| ---------- | ------------ |
| `fb_searchable_fields` | `"key"` |
| `fb_form_versions` | `["form_key", "version"]` |

The column of a searchable field travels in the revision's field part, so the target receives the
column and the row together. Submissions are data: never mark a submission collection.

### Export and import from the project (`/api/config-transfer`)

A project moves its own configuration with these routes (the project is the caller's own; no
tenant id):

| Operation | Route | Who |
|---|---|---|
| Publish this project's configuration as a revision | `POST /api/config-transfer/revisions` | Project administrator or `config:transfer` |
| List / read revisions (the document is the export) | `GET /api/config-transfer/revisions[/{number}]` | Project administrator or `config:transfer` |
| Import a revision document | `POST /api/config-transfer/imported-revisions` | Project administrator |
| List / read imports | `GET /api/config-transfer/imported-revisions[/{number}]` | Project administrator or `config:transfer` |
| What an apply would change | `POST /api/config-transfer/imported-revisions/{number}/dry-run` | Project administrator |
| Apply | `POST /api/config-transfer/imported-revisions/{number}/apply` | Project administrator |
| Poll a run (`plan.changes` per kind, conflicts) | `GET /api/config-transfer/import-runs/{run}` | Project administrator or `config:transfer` |
| Import state | `GET /api/config-transfer/import-state` | Project administrator or `config:transfer` |
| Adopt Id_Map entries (resolve `local_object` conflicts) | `POST /api/config-transfer/id-map` | Project administrator |

- `config:transfer` is a module access key (`{ "module_access": { "config:transfer": true } }` on a
  policy); nobody holds it until an administrator adds it. Import, dry run and apply stay with the
  project administrator, since an apply writes roles, policies and permissions.
- Re-importing a stored revision answers 200 and stores nothing; a dry run after its apply
  reports no change. A revision's `summary` counts `config_rows` when it carries any.
- Each publish, import, dry run and apply is an activity entry:
  `GET /api/activity?filter[collection][_eq]=daas_config_transfer` (`action` `config_publish`,
  `config_import`, `config_dry_run`, `config_apply`, `config_id_map`). Publish and import
  entries, a re-import included, carry the revision number as `item`. A holder of `audit:read`
  reads these entries too.
- A dry run reports a `local_object` conflict for an imported object that this project already
  holds under another id, with the match in `id_map_proposals` (`source_id` → `target_id`).
  Resolve it with `POST /api/config-transfer/id-map`
  `{ "revision": 3, "entries": [{ "kind": "role", "source_id": "…", "target_id": "…" }] }`: a
  `target_id` from the proposal adopts the existing object, a fresh UUID creates a new one. The
  answer is the merged map; a contradiction with an existing entry is 409 and merges nothing; no
  entries, an unknown kind or a source named twice is 400. Then repeat the dry run.
- The screen is the stock `config-transfer` component (`ConfigTransferPanel`: revisions and
  publish, import, dry run, plan and conflicts, apply, import state). Put it on an admin-only page;
  do not build one, and do not look for one in the Studio.
