---
name: Endpoint Extensions (Engine project)
description: Endpoint extensions of an Engine project — your own server code at POST /api/endpoints/:name, how to create, write and call it, its answers and errors, transactions and updateWhere, and public endpoints.
applyTo: "**/*.{ts,tsx}"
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

# Endpoint Extensions (Engine project)

An endpoint extension is JavaScript stored in the Engine and called by the application at `POST /api/endpoints/:name`. Use it where a normal backend would have a service method: several writes that succeed or fail together, or a rule whose answer the application needs. The [hooks-extensions skill](../SKILL.md) says when a hook, a custom service or a conditional PATCH is the better tool.

It needs Engine 1.1.0-dev.17 (data service version 2026.12.23.1) or later. On an older Engine it is not available: tell the developer so and stop.

## Create It

Only an administrator creates, changes or deletes an endpoint. Three ways, by release:

| Way | Available |
| --- | --- |
| `POST /api/extensions` with an administrator's access token | From Engine 1.1.0-dev.17 |
| The Engine's MCP tool `extensions` | In releases after 1.1.0-dev.17: only when the tool's `type` lists `endpoint` |
| The Studio's Extensions module | In releases after the Studio that ships with 1.1.0-dev.17: only when its Type field offers Endpoint |

```bash
curl -X POST "$ENGINE_URL/api/extensions" \
  -H "Authorization: Bearer $ADMIN_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "order-summary",
    "type": "endpoint",
    "status": "active",
    "timeout_ms": 5000,
    "code": "export default async ({ body, services }) => { const order = await services.items(\"orders\").readOne(body.order_id); return { order }; }"
  }'
```

| Field | Rule |
| --- | --- |
| `name` | The URL. Matches `^[a-z0-9][a-z0-9_-]{0,63}$`; a name another endpoint has is `400 ENDPOINT_NAME_TAKEN` |
| `event` | Leave it out. An endpoint with an event is refused with `400` |
| `status` | An omitted `status` is `inactive`, and an inactive endpoint answers `404`. Create it `active`, or activate it later |
| `timeout_ms` | 1 to 60000, default 5000 |
| `public` | Default `false`. See [Public Endpoints](#public-endpoints) before setting it |
| `code` | Code that does not compile is refused with `400` and nothing is stored |

Change it with `PATCH /api/extensions/:id`; the change is live for the next call. To clone one, send a valid `name` with `POST /api/extensions/:id/clone`: the default name of a copy ends in ` (copy)`, which is no valid URL name. A copy starts inactive and not public.

## Write the Handler

```javascript
export default async ({ body, accountability, client, services }) => {
  return { hello: accountability.user };
};
```

- `body` is the parsed JSON body, or null when the request had none. It comes from the caller: check every value before using it.
- `accountability` is `{ user, role, roles, admin, app, policies, moduleKeys }` of the caller, as in a hook.
- `client` is `{ app, version }` from the caller's `X-Buildpad-Client` header, or null. It is a hint, never a proof of who calls.
- `services` is what a hook has: see the [Engine services API](engine-services-api.instructions.md). There is no npm package, no SQL and no timer.
- Plain statements work too, without `export default`, with the same four names in scope: `return { doubled: body.n * 2 };`

**It runs as the calling user.** `services.items` applies that user's own grants. `services.items(collection, { elevated: true })` acts as an administrator, as in a hook: then the handler itself is the only check, so test the caller's right (`accountability.admin || accountability.moduleKeys.includes('...')`) and the body first.

An `X-Resource-Uri` header the caller holds an assignment for becomes the run's tenant path. Without one, a call on a scoped collection is refused with `MISSING_SCOPE`.

## Call It

Send the signed-in user's access token, from the application's own server route or from the SDK. A static token, of either kind, is refused with `401`, so a worker cannot call an endpoint with `DAAS_TOKEN`: it uses the item routes.

```typescript
const response = await fetch(`${process.env.NEXT_PUBLIC_BUILDPAD_DAAS_URL}/api/endpoints/checkout`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ voucher_id, lines, order }),
});
if (!response.ok) {
  const { errors } = await response.json();
  throw new Error(errors?.[0]?.message ?? 'The request failed'); // errors[0].extensions.code names the case
}
const { data } = response.status === 204 ? { data: null } : await response.json();
```

| The handler | The answer |
| --- | --- |
| Returns a value (`null` included) | `200 { "data": <value> }` |
| Returns nothing | `204` |
| `throw { status: 409, message: 'Sold out' }` (400 to 599) | That status and message, code `ENDPOINT_ERROR` |
| Lets a service refusal through (no grant, lock wait) | Its own status and code (`403 FORBIDDEN`, `409 LOCK_TIMEOUT`) |
| Throws anything else, such as `new Error(...)` | `500 ENDPOINT_FAILED`, without the message |
| Runs longer than `timeout_ms` | `504 ENDPOINT_TIMEOUT`; an open transaction is rolled back |

| The request | The answer |
| --- | --- |
| No active endpoint has the name | `404 ROUTE_NOT_FOUND` |
| No token, and the endpoint is not public | `401` |
| The body is not JSON | `400` |
| The body is larger than 1 MiB | `413` |
| The Engine is running as many scripts as it can | `503 SCRIPT_CAPACITY` with `Retry-After`; nothing ran, so the call may be sent again |

A user-facing message must be thrown as `{ status, message }`: the text of an `Error` never reaches the caller.

## Example: A Checkout in One Transaction

```javascript
// endpoint: checkout
export default async ({ body, services }) => {
  const lines = Array.isArray(body?.lines) ? [...body.lines] : [];
  if (!lines.length || lines.some((l) => !Number.isInteger(l.qty) || l.qty < 1)) {
    throw { status: 400, message: 'Each line needs a quantity of 1 or more' };
  }
  // Every checkout locks products in the same order, so two of them cannot wait for each other
  lines.sort((a, b) => String(a.product_id).localeCompare(String(b.product_id)));

  return services.transaction(async (tx) => {
    const voucher = await tx.items('vouchers').readOne(body.voucher_id, { lock: 'update' });
    if (voucher.remaining < 1) throw { status: 409, message: 'Voucher used up' };

    for (const line of lines) {
      const changed = await tx.items('products').updateWhere(
        { id: line.product_id, stock: { _gte: line.qty } },
        { stock: { _dec: line.qty } },
      );
      if (!changed) throw { status: 409, message: `Out of stock: ${line.product_id}` };
    }

    await tx.items('vouchers').updateOne(voucher.id, { remaining: voucher.remaining - 1 });
    return tx.items('orders').createOne({ customer: body.order?.customer, status: 'pending_payment' });
  });
};
```

A throw rolls everything back. `createOne` returns the new order's id, so the answer is `{ "data": "<id>" }`.

As written, the caller needs `read` and `update` on `vouchers` and `products`, and could then change stock through the item routes too. To give buyers no such grant, pass `{ elevated: true }` to those `tx.items` calls and keep every check in the handler.

**`updateWhere(filter, data)`** returns the number of rows changed. It locks each matching row and checks the filter again as it writes, so of two buyers of the last unit exactly one gets `1` and the other `0`. An empty filter, or `_inc`/`_dec` on a field that is not numeric, is `400`. The rules of `services.transaction` are in the [atomic-writes skill](../../atomic-writes/SKILL.md).

## Public Endpoints

`"public": true` lets a request with no `Authorization` header run the endpoint. Anyone on the internet can then call it. Set it only when the developer asked for a public endpoint.

- It runs with the public role's grants and no user: `accountability.user` is null, and `{ elevated: true }` has no effect. It can read what the public role may read; writes through `services.items` are refused.
- The request names its tenant itself, in the header `X-Tenant-Id` (`NEXT_PUBLIC_BUILDPAD_TENANT_ID`); without it the endpoint is not found. This is an exception to the rule that the data API serves nothing without a session. In the mode `customer-tenants` that variable names the Blueprint, so a public endpoint acts there: never send a customer's tenant id.
- It has no rate limit of its own, only the Engine's general one. Keep the work small.
- A request that does send a token is authenticated, and a bad one is `401`: it is never treated as public.

## Check It

There is no test route. Call the endpoint once as a user who should succeed and once as one who should not, read its console lines in the Engine's log (`GET /api/logs`), and delete the scratch data. Each call writes an activity row with the action `endpoint` and the comment `<name> <status>`. Test a stock or quota rule with parallel calls: the [atomic-writes skill](../../atomic-writes/SKILL.md) has the recipe.
