# KrakStack Auth for Alchemy

Use an existing, onboarded Auth server with the standard admin APIs:

```ts
import * as KrakstackAuth from "@krak-stack/auth/alchemy";
import * as Alchemy from "alchemy";
import { Effect } from "effect";

export default Alchemy.Stack("Shop", {
  providers: KrakstackAuth.providers({ url: "http://localhost:3001" }),
  state: Alchemy.localState(),
}, Effect.gen(function* () {
  const auth = yield* KrakstackAuth.App("Shop", {
    name: "Shop",
    origin: "https://shop.example.com",
  });
  // Pass ...auth.env to the application server's environment.
  return { projectId: auth.project.id, hostname: auth.domain.hostname };
}));
```

Alchemy prompts for admin email and password and keeps the session in memory for that operation. For login with MFA or SSO, supply `sessionCookie` as a redacted `name=value` pair from a completed admin login to that same origin. Use HTTPS except for HTTP loopback. Use separate stages for separate servers. Keep state private: it contains generated app credentials. A key lookup cannot recover the original secret.

`Domain` registers an externally managed host. `Webhook` takes `{ project, url }` and exposes `secret`; the server supports one webhook per project. `OAuthClient` takes `{ project, name, redirectUris }` and requires an admin session for Better Auth's ownership checks.

`App` always creates a project, domain, service key and webhook. The webhook targets `/api/webhooks/auth` on the supplied origin unless you specify `webhookUrl`. Use `env: { ...auth.env }` on the server to supply the SDK with the Auth URL, project ID, scoped `auth:proxy` key and webhook signing secret. Only `VITE_KRAKSTACK_AUTH_PROJECT_ID` is public.

For local Docker, import `@krak-stack/auth/alchemy/docker` as `DockerAuth`, use `DockerAuth.providers()` and deploy `yield* DockerAuth.Backend("Auth", { image, origins: ["http://localhost:3000"] })` in a separate stack. Pass its private `backend` output to `KrakstackAuth.providers({ backend })`. The server accepts the generated `AUTH_ADMIN_KEY` for project, domain, key and webhook management across the instance. Leave it unset on session-only servers. Never pass it to the application.
