---
slug: auth-pages
path: /docs/auth-pages
title: Auth pages
description: Add application-owned sign-in, verification, password reset, and two-factor routes around the packaged forms.
icon: lucide:boxes
order: 20
locale: en
section: frontend
type: how-to
---

# Auth pages

The SDK provides the auth forms, but your application owns their routes, layout, metadata, and navigation. This keeps the experience consistent with the rest of your product while Krakstack Auth owns credentials and sessions.

## Required provider

Mount `KrakstackAuthProvider` above every auth page. For the recommended proxy setup, omit `baseUrl` so the browser client uses the application's own origin.

Apply `provideAuth` to the parent component as shown in [Effect UI components and CSS](/docs/components).

## Add the form routes

| Route             | Component       | Purpose                                    |
| ----------------- | --------------- | ------------------------------------------ |
| `/sign-in`        | `SigninLive`        | Password, email-code, and social sign-in   |
| `/verify-email`   | `VerifyEmailLive`   | Email verification code                    |
| `/reset-password` | `ResetPasswordLive` | Request or complete a password reset       |
| `/2fa`            | `TwoFactorLive`     | TOTP, email-code, or backup-code challenge |

```ts
import { SigninLive, type SigninPageProps } from "@krak-stack/auth/signin/html";
import type { Html } from "effect/ui/html";

// The host owns session refresh and navigation.
export const signInPage = <Msg>(
  h: Html.H<Msg>,
  props: SigninPageProps,
  navigate: (href: string, authenticated: boolean) => Msg,
) =>
  SigninLive(h, {
    props,
    onEmit: {
      Navigate: ({ href, authenticated }) => navigate(href, authenticated),
      StepChanged: () => undefined,
    },
  });
```

Handle `Navigate` in the host. Refresh the session after authentication and preserve signed OAuth parameters during navigation. For password recovery, pass the callback as `redirectTo`, wrap the token in `Redacted` and handle `PasswordChanged`.

## Protected application routes

`KrakstackAuthRequired` waits for project configuration. It does not require a signed-in user. Read `AuthProviderState.session` in a descendant and check for a successful, non-null session before rendering private content. Enforce access on the server.

```ts
import { KrakstackAuthRequired } from "@krak-stack/auth/auth-provider/html";
import { Loading } from "@krak-stack/registry/loading/html";
import type { Html } from "effect/ui/html";

// Render inside KrakstackAuthProvider.
export const Example = <Msg>(h: Html.H<Msg>) =>
  KrakstackAuthRequired(h, {
    props: {},
    slots: {
      content: h.main.children("Your page content"),
      fallback: Loading(h, { props: {} }),
    },
  });
```

## Organization access

Use `MemberRequired` to check membership and offer pending invitations. Enforce permissions on the server for every request.

```ts
import {
  KrakstackAuthProvider,
  provideAuth,
} from "@krak-stack/auth/auth-provider/html";
import { MemberRequired } from "@krak-stack/auth/member-required/html";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

export const OrganizationPage = Html.component({
  name: "OrganizationPage",
  props: Schema.Struct({ organizationId: Schema.String }),
  model: Schema.Null,
  message: Schema.Never,
})
  .make({
    init: () => null,
    update: () => null,
    view: (h) =>
      KrakstackAuthProvider(h, {
        props: {},
        view: () =>
          MemberRequired(h, {
            props: { organizationId: h.props.organizationId },
            slots: { content: h.p.children("Organization dashboard") },
          }),
      }),
  })
  .pipe(provideAuth);
```
