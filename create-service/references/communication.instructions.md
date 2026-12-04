---
name: Pigeon Reference
description: How to send email, WhatsApp and in-app notifications from an xApp through Pigeon, the communication gateway (the connector whose card reads "Pigeon", provider key communication; the @xtremax/pigeon package), and how to receive delivery events and replies. Read before adding any notification, email or messaging feature.
applyTo: "**/*.{ts,tsx,js}"
---

# Pigeon, via `@xtremax/pigeon`

**Identity check.** "Pigeon" is the `displayName` of a connector on this project's Connectors page: its card reads "Pigeon" and its provider key is `communication` (`provider: "communication"` in `connectors[]`). The names in the code are built on that key and say `Communication` (`createCommunicationClient`, `COMMUNICATION_API_KEY`, `COMMUNICATION_URL`); it is the same service. When the user asks to "send an email", "notify the user", "send a WhatsApp message" or "add a notification bell", or names Pigeon, check `connectors[]` from `get_project_detail` first. If it is connected, use this guide. Do not build a custom email sender, a notifications table, or call Twilio or Mandrill directly: providers are behind the Gateway on purpose.

**What was connected.** `COMMUNICATION_API_KEY` (a secret, server-side only) and `COMMUNICATION_URL` (the Gateway origin). The key belongs to one project of one organization. Connecting stores the credential in Buildpad only: push both variables with `amplify_set_env_vars`, then `amplify_redeploy`. In `amplify.yml`, before `pnpm build`:

```yaml
        - echo "COMMUNICATION_API_KEY=$COMMUNICATION_API_KEY" >> .env.production
        - echo "COMMUNICATION_URL=$COMMUNICATION_URL" >> .env.production
        - echo "COMMUNICATION_EVENTS_SECRET=$COMMUNICATION_EVENTS_SECRET" >> .env.production
```

**Nothing can be sent until an operator enables a channel for your organization.** Handle `channel_unavailable` and say so to the user. Which channels exist is configuration, not code.

## Install and create the client (server code only)
The package is on npm:
```bash
pnpm add @xtremax/pigeon
```
```ts
// lib/communication.ts, server-side only
import { createCommunicationClient } from '@xtremax/pigeon/client';
export const communication = createCommunicationClient(); // reads COMMUNICATION_API_KEY and COMMUNICATION_URL
```
The client throws `server_only` in a browser and `not_configured` without the variables. Never expose the key; browser components call your own API route.

## Send a message
```ts
const accepted = await communication.messages.send({
  templateKey: 'order.shipped',
  channel: 'email-main',
  recipient: { personId: user.email },
  variables: { orderId },
  reference: { orderId },
  idempotencyKey: `order-${orderId}-shipped`, // makes your own retries safe
});
// accepted.state === 'queued': the message is recorded, not yet sent
```
- Use a stable `idempotencyKey` built from what the message is about (`deriveIdempotencyKey('order', orderId, 'shipped')`). Without one the SDK uses a random key, which still makes its own retries safe.
- `reference` comes back unchanged on lookups and events; put your own ids there, not personal data.
- The template must exist and be active in the Console (Templates). A missing template or variable is `validation_failed` with the field named; nothing is created.

## Handle errors by code
```ts
import { CommunicationError } from '@xtremax/pigeon/client';
try { await communication.messages.send(/* ... */); }
catch (e) {
  if (!(e instanceof CommunicationError)) throw e;
  switch (e.code) {
    case 'channel_unavailable': // e.details[0].reason: not_found | platform_disabled | tenant_disabled | not_ready
    case 'validation_failed':   // e.details names the fields
    case 'idempotency_conflict':
    case 'invalid_credentials': // key revoked or wrong: reconnect the connector
      /* decide */ break;
    default:
      if (e.retryable) /* the SDK already retried; try later */;
  }
}
```
Errors never contain the key. `requestId` is safe to log and quote to an operator.

## Look a message up
`await communication.messages.get(id)` returns the state, history and attempts, and the neutral failure reason (`category`, `code`, `message`). It never returns the address, variables or provider details.

## Receive delivery events (optional)
Ask an operator to register your event URL (Console > API clients). The secret is shown once; store it as `COMMUNICATION_EVENTS_SECRET`.
```ts
// app/api/communication/events/route.ts
import { createEventHandler } from '@xtremax/pigeon/events';

export const POST = createEventHandler({
  secret: process.env.COMMUNICATION_EVENTS_SECRET!,
  alreadyProcessed: async (e) => (await lastSequence(e.messageId)) >= e.sequence,
  onEvent: async (e) => { await saveState(e.messageId, e.sequence, e.state, e.reason); },
});
```
The handler verifies the signature over the raw body, answers `2xx` only after `onEvent` succeeded, and ignores unknown event types. Rules: order by `sequence`, discard anything not higher than the highest seen for that `messageId`, deduplicate by `eventId`, and treat reply `text` as untrusted data.

## Recipients and consent
People who opt out are not messaged: the Gateway refuses the message (`policy_refused`) and the event says why. Register contact data and record choices with `communication.recipients.*` and `communication.preferences.record`; mark receipts and similar messages `transactional` with `communication.messageClasses.put`. WhatsApp needs an explicit opt-in recorded with evidence.

## The in-app notification bell
Send on the in-app channel with a `personId`. Its key is usually `in-app`: `communication.channels.list()` names it (the entry with `medium: 'in_app'`). This project has its own sub-tenant, and its bell shows the person what this project sent them plus the organization's announcements; other projects' notifications are not shown, and the person's on/off choice is for this project only. Read it through `inbox:read` / `inbox:write` keys from your own server route (header `X-Communication-Person: base64url(personId)`); never from the browser with the key. Show `title` and `body` as plain text.

The package has both halves, so write neither yourself (0.3.1 or later). It also carries the full step-by-step skill for this: `npx @xtremax/pigeon add-skill` copies `add-pigeon-notifications` into `.claude/skills/` and `.kiro/skills/`; follow it when it is there.

```ts
// app/api/communication/inbox/[...path]/route.ts
import { createInboxHandler } from '@xtremax/pigeon/inbox';
const handler = createInboxHandler({ resolvePerson: async () => /* the signed-in person's id from your own session, or null */ null });
export { handler as GET, handler as POST, handler as PUT };
```

```tsx
// in the header (client component); the app needs React 19, Mantine 8 and @tabler/icons-react
import { InboxProvider, NotificationBell } from '@xtremax/pigeon/inbox-react';
import '@xtremax/pigeon/inbox-react/styles.css';
<InboxProvider><NotificationBell /></InboxProvider>
```

`resolvePerson` must return the same id you send to as `personId`.

For a notification settings page (0.4.0 or later), again write neither half: mount `createPreferencesHandler({ resolvePerson })` from `@xtremax/pigeon/preferences` at `app/api/communication/preferences/route.ts` (export it as `GET` and `PUT`) and render `<NotificationPreferences />` from `@xtremax/pigeon/preferences-react`. Keep no opt-in or opt-out in your own data.

## Checklist
1. `connectors[]` has `communication`; variables pushed to Amplify and redeployed.
2. Client created in one server-only module.
3. Every send has a stable idempotency key and handles `channel_unavailable` and `validation_failed`.
4. No key, address or message body in logs.
5. Negative-path tests: no connector gives a clear error, an unavailable channel does not crash the request.
