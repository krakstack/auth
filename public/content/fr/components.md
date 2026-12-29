---
slug: components
path: /docs/components
title: Composants Effect UI et React et styles CSS
description: Installez le fournisseur, les formulaires, contrôles de compte, gardes d'accès et la source Tailwind du paquet.
icon: lucide:paintbrush
order: 21
locale: fr
section: frontend
type: reference
---

# Composants Effect UI et React et styles CSS

Installez le SDK et ses dépendances homologues. Importez les composants depuis `@krak-stack/auth/<feature>/html`.

```bash
bun add @krak-stack/auth @krak-stack/registry effect cn
```

## React

Dans une application React, utilisez `@krak-stack/auth/<feature>/react`, notamment `@krak-stack/auth/auth-provider/react` et `@krak-stack/auth/signin/react`. Configurez `@/components/ui` pour les composants shadcn du registre et installez les dépendances React :

```bash
bun add react react-dom @base-ui/react @tanstack/react-router @tanstack/react-virtual class-variance-authority input-otp lucide-react
```

Encadrez vos routes React avec les deux fournisseurs. `useAuth()` lit l’état du fournisseur et `useSession()` lit la session courante. Le fournisseur d’authentification synchronise la langue de l’interface avec le compte de l’utilisateur connecté.

```tsx
import { KrakstackProvider } from "@krak-stack/registry/krakstack-provider/react";
import { KrakstackAuthProvider } from "@krak-stack/auth/auth-provider/react";

<KrakstackProvider locale="fr" locales={["en", "fr"]}>
  <KrakstackAuthProvider projectId="votre-identifiant-de-projet">
    {children}
  </KrakstackAuthProvider>
</KrakstackProvider>
```

## Configuration Tailwind CSS

```css
@import "tailwindcss";
@import "@krak-stack/auth/tailwind.css";
```

## Fournisseur

Enveloppez les routes dans `KrakstackAuthProvider` et appliquez `provideAuth` au composant hôte. Les descendants lisent `AuthProviderState` pour accéder aux requêtes de session, d’organisation et de projet.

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

## Synchronisation de la langue

Le fournisseur hérite de la langue du `KrakstackProvider` parent. Passez `locale` pour la remplacer. L’application hôte enregistre la préférence après connexion, sauf en cas d’usurpation d’identité. Les courriels utilisent la langue du destinataire, puis celle de la requête et enfin l’anglais.

## Contrôles de compte

Utilisez `UserButtonLive` de `@krak-stack/auth/user-button/html` et `OrganizationSwitcher` de `@krak-stack/auth/organization-switcher/html` dans le fournisseur. Activez `loadOrganizations` et `loadActiveOrganization` pour le sélecteur. Consultez [Pages d’authentification](/docs/auth-pages) pour les formulaires et les contrôles d’accès.
