````instructions
---
name: xAnalytics API Reference
description: How to add the xAnalytics tracker to a web application to record page views, engagement, clicks, form submits, errors and custom events, once xAnalytics is connected via the Buildpad platform's Connectors page
applyTo: "**/*.{ts,tsx,js}"
---

# xAnalytics, via the tracker tag

**Identity check:** "xAnalytics" is the `displayName` of a connector on this project's Connectors page (`key: "xanalytics"` in `connectors[]`). If the user asks to "add analytics", "track page views" or "add xAnalytics" and `connectors[]` has an entry with `key: "xanalytics"`, use this doc. Do not suggest Google Analytics or another product. If there is no such entry, tell the user to connect xAnalytics on the Connectors page first.

This doc assumes xAnalytics is connected (check `get_project_detail`'s `connectors[]`). `connectors[]` gives two env vars: `XANALYTICS_KEY` (the tracking key) and `XANALYTICS_BASE_URL` (the xAnalytics address, `https://xanalytics.apps.buildpad.ai`). Always read the exact names from `connectors[]`.

**The tracking key is public.** It is the site's id, a lowercase UUID. It only lets the tracker send hits, and only from the site's allowed hosts. It grants no read access to the data. It is fine in client-side markup. Still read it from an env var and do not commit it.

**`authHeaderStyle` is `{ header: "data-site" }`, but there is no HTTP header.** The key goes in the tracker tag's `data-site` attribute. Never send it as a request header, and never call xAnalytics from a custom service. There is no server-side API for the app to call.

**What was provisioned for you:** auto-provisioning created one xAnalytics site for this project, named `{orgName}-{projectName}-{projectId}`. The user who connected it is the site's admin and sees the reports on the xAnalytics dashboard. Reports live there, not in this app: do not build a reporting UI.

**Running locally (`pnpm dev`):** the `connectors[]` entry also carries `envVars` with the real values. Write them into `.env.local` (do not commit it) and restart `pnpm dev`. Hits from `localhost` are dropped unless the site allows that host, so expect no data in the dashboard from local runs. The tag still loads, which is enough to check the wiring.

**Deploying:** connecting xAnalytics only stores the credential in Buildpad. It does **not** push `XANALYTICS_KEY`/`XANALYTICS_BASE_URL` to the deployed app. After adding the tag, push the same `envVars` map with `amplify_set_env_vars`, then `amplify_redeploy` (see the `amplify-env-vars` skill).

## 1. Add the tracker tag (the whole integration)

Add it once in the root layout with `next/script`. The layout is a Server Component, so `process.env` is read on the server at render time and the values are written into the HTML. The variables do **not** need a `NEXT_PUBLIC_` prefix. Do not move this into a `'use client'` component: there `process.env.XANALYTICS_KEY` is `undefined`.

```tsx
// app/[lang]/layout.tsx in a Buildpad app, app/layout.tsx elsewhere (Server Component, no 'use client')
import Script from 'next/script';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const xaBaseUrl = process.env.XANALYTICS_BASE_URL;
  const xaKey = process.env.XANALYTICS_KEY;

  return (
    <html lang="en">
      <body>
        {children}
        {xaBaseUrl && xaKey && (
          <Script src={`${xaBaseUrl}/t.js`} data-site={xaKey} strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
```

If the layout is statically rendered at build time, the values are baked in at build. That is why a redeploy is needed after setting the env vars.

For a plain HTML page:

```html
<script src="https://xanalytics.apps.buildpad.ai/t.js" data-site="<XANALYTICS_KEY value>" defer></script>
```

**Tracked automatically, no code needed:** page views, engaged time, outbound links, `tel:` and `mailto:` clicks, form submits, JavaScript errors, and route changes in a single-page app (Next.js client navigation included). Do not add your own page-view calls.

## 2. Custom events

The tracker sets a global `window.xa`. Call it from client code:

```ts
xa.track('signup_completed', 'pro plan');
xa.track('report_export', { label: 'monthly', feature: 'reports', ms: 1240, result: 'ok', code: '200' });
```

- Event names match `^[a-z][a-z0-9_]{0,39}$`: lowercase, start with a letter, at most 40 characters.
- Labels are at most 300 characters.
- The second argument is a label string, or an object with any of `label`, `feature`, `ms`, `result`, `code`.
- Never put personal data (emails, names, ids) in names or labels.

The script loads after the page is interactive, so `window.xa` may not exist yet. Guard every call:

```ts
// lib/analytics.ts
type XaProps = { label?: string; feature?: string; ms?: number; result?: string; code?: string };
declare global {
  interface Window {
    xa?: { track: (name: string, props?: string | XaProps) => void; identify: (email: string) => void };
  }
}

export function track(name: string, props?: string | XaProps) {
  if (typeof window !== 'undefined') window.xa?.track(name, props);
}

export function identify(email: string) {
  if (typeof window !== 'undefined') window.xa?.identify(email);
}
```

## 3. Identify signed-in users

Call `xa.identify(email)` once after sign-in, from client code. xAnalytics stores only a keyed hash of the email, not the email itself. Do not call it for anonymous visitors.

## 4. Consent and cookies

The tracker sets two cookies: `_xa` (13 months) and `_xa_s` (30 minutes). If the app needs consent for analytics cookies, render the `<Script>` only after the user agrees. For example, read the consent choice in the layout (from a cookie) and render the tag only when it is set. To stop tracking, remove the tag and clear `_xa` and `_xa_s`.

## 5. Content Security Policy

If the app sets a CSP, allow `https://xanalytics.apps.buildpad.ai` in both `script-src` (to load `t.js`) and `connect-src` (to send hits). Use the `XANALYTICS_BASE_URL` value if you build the header from env.

## 6. Failures are silent

The tracker never throws into the app and shows no error. When something is wrong, data just does not appear:

- **Host not allowed.** Hits from a host that is not on the site's allow-list are dropped silently. Buildpad adds the app's Amplify addresses and custom domains to the site for an auto-provisioned connector. With a pasted key, the site owner must allow the host in xAnalytics.
- **Env vars missing.** The guard in the layout renders no tag. Check the deployed app's env vars.
- **CSP blocks it.** The browser console shows a CSP error for `t.js` or the hit request.
- **Bad event name.** A name that does not match the pattern is ignored.

## 7. Testing

- In the browser, open DevTools → Network. Check that `t.js` loads with status 200 and that hit requests go to the xAnalytics address after each page change.
- Check `window.xa` exists in the console.
- Check the page HTML has `data-site="<the key>"` on the script tag.
- In unit tests, do not load the real tracker. Mock `window.xa` (for example `window.xa = { track: vi.fn(), identify: vi.fn() }`) and assert the calls. With the guarded helpers above, code also runs fine when `window.xa` is absent.
- Real data shows on the xAnalytics dashboard only from an allowed host, so check it on the deployed app.
````
