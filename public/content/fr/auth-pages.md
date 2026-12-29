---
slug: auth-pages
path: /docs/auth-pages
title: Pages d'authentification
description: Ajoutez les routes de connexion, vérification, réinitialisation et deuxième facteur autour des formulaires fournis.
icon: lucide:boxes
order: 20
locale: fr
section: frontend
type: how-to
---

# Pages d'authentification

Le SDK fournit les formulaires, mais votre application possède les routes, la mise en page, les métadonnées et la navigation. L'expérience reste cohérente avec votre produit tandis que Krakstack Auth gère les identifiants et sessions.

## Fournisseur requis

Placez `KrakstackAuthProvider` au-dessus de toutes les pages auth. Avec le proxy recommandé, omettez `baseUrl` afin que le client navigateur utilise l'origine de l'application.

Appliquez `provideAuth` au composant parent comme dans [Composants Effect UI et CSS](/docs/components).

## Ajouter les routes

| Route             | Composant       | Fonction                                         |
| ----------------- | --------------- | ------------------------------------------------ |
| `/sign-in`        | `SigninLive`        | Mot de passe, code courriel et connexion sociale |
| `/verify-email`   | `VerifyEmailLive`   | Code de vérification du courriel                 |
| `/reset-password` | `ResetPasswordLive` | Demande ou finalisation d'une réinitialisation   |
| `/2fa`            | `TwoFactorLive`     | Défi TOTP, courriel ou code de secours           |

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

Traitez `Navigate` dans l’application hôte. Actualisez la session après connexion et conservez les paramètres OAuth signés pendant la navigation. Pour réinitialiser le mot de passe, passez le rappel dans `redirectTo`, protégez le jeton avec `Redacted` et traitez `PasswordChanged`.

## Routes protégées

`KrakstackAuthRequired` attend la configuration du projet sans exiger de connexion. Dans un composant descendant, consultez `AuthProviderState.session` et vérifiez que la requête a réussi et que la session existe avant d’afficher le contenu privé. Contrôlez l’accès sur le serveur.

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

## Accès à l’organisation

Utilisez `MemberRequired` pour vérifier l’adhésion et proposer les invitations en attente. Vérifiez les autorisations sur le serveur à chaque requête.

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
