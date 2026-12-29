---
slug: quickstart
path: /docs/quickstart
title: Application quickstart
description: Connect an Effect UI application to an existing Krakstack Auth instance through the recommended same-origin proxy.
icon: lucide:terminal
order: 2
locale: en
section: start
type: tutorial
---

# Application quickstart

This tutorial verifies the application-to-auth boundary before adding sign-in pages or protected APIs. It assumes a Krakstack Auth instance is already running and reachable over HTTPS.

## Prerequisites

- A Krakstack Auth origin such as `https://auth.example.com`
- An Effect UI application
- Bun and a server environment variable store
- An optional project ID when project-specific branding or sign-in methods are required

The current published container is built for the official instance and embeds build-time `VITE_*` configuration. Operators deploying another origin should read [configuration](/docs/configuration) before relying on the image.

## Install the server package

```bash
bun add @krak-stack/auth effect
```

This quickstart uses the server-only proxy export. The Effect UI component distribution has additional integration requirements documented in [Effect UI components and CSS](/docs/components).

## Configure the upstream

```env
KRAKSTACK_AUTH_URL=https://auth.example.com
```

`KRAKSTACK_AUTH_URL` is server-only. Do not create a `VITE_*` copy for the proxy flow.

## Add the auth proxy

Forward every method under `/api/auth/*` from your server request handler:

```ts
import { proxyAuthRequest } from "@krak-stack/auth/server";

const authUrl = process.env.KRAKSTACK_AUTH_URL;
if (!authUrl) throw new Error("KRAKSTACK_AUTH_URL is required");

export function handle(request: Request) {
  if (new URL(request.url).pathname.startsWith("/api/auth/")) {
    return proxyAuthRequest(request, authUrl);
  }
  return new Response(null, { status: 404 });
}
```

The target comes only from trusted server configuration. Never turn this route into a caller-controlled open proxy.

Applications that already use an Effect HTTP router can compose the proxy with their existing HttpApi layer instead. See [Compose with an Effect API](/docs/proxy#compose-with-an-effect-api).

## Verify the boundary

Start the application and open:

```text
https://app.example.com/api/auth/ok
```

A successful response proves that the application can reach the auth API through its own origin. This endpoint is a liveness check; it does not prove PostgreSQL, email, storage, or other dependencies are ready.

Continue with the [complete proxy guide](/docs/proxy), then add [auth pages](/docs/auth-pages).
