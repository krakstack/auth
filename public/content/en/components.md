---
slug: components
path: /docs/components
title: Effect UI and React components and CSS
description: Install the provider, forms, account controls, access guards, and Tailwind source required by the component package.
icon: lucide:paintbrush
order: 21
locale: en
section: frontend
type: reference
---

# Effect UI and React components and CSS

Install the SDK and its peers. Import components from `@krak-stack/auth/<feature>/html`.

```bash
bun add @krak-stack/auth @krak-stack/registry effect cn
```

## React

For React apps, use `@krak-stack/auth/<feature>/react`, including `@krak-stack/auth/auth-provider/react` and `@krak-stack/auth/signin/react`. Configure `@/components/ui` for the registry’s shadcn components and install the React peers:

```bash
bun add react react-dom @base-ui/react @tanstack/react-router @tanstack/react-virtual class-variance-authority input-otp lucide-react
```

Wrap your React routes in both providers. `useAuth()` reads the provider state, and `useSession()` reads the current session. The auth provider syncs the interface language to the signed-in user’s account.

```tsx
import { KrakstackProvider } from "@krak-stack/registry/krakstack-provider/react";
import { KrakstackAuthProvider } from "@krak-stack/auth/auth-provider/react";

<KrakstackProvider locale="en" locales={["en", "fr"]}>
  <KrakstackAuthProvider projectId="your-project-id">
    {children}
  </KrakstackAuthProvider>
</KrakstackProvider>
```

## Tailwind CSS setup

```css
@import "tailwindcss";
@import "@krak-stack/auth/tailwind.css";
```

## Provider

Wrap the routes in `KrakstackAuthProvider` and apply `provideAuth` to the host. Descendants read `AuthProviderState` for session, organization and project queries.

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

## Locale syncing

The provider inherits the enclosing `KrakstackProvider` locale. Pass `locale` to override it. The host application saves the account preference after sign-in and skips impersonated sessions. Emails use the recipient’s saved locale, then the request language, then English.

## Account controls

Use `UserButtonLive` from `@krak-stack/auth/user-button/html` and `OrganizationSwitcher` from `@krak-stack/auth/organization-switcher/html` inside the provider. Enable `loadOrganizations` and `loadActiveOrganization` for the switcher. See [Auth pages](/docs/auth-pages) for forms and access guards.
