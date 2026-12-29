# @krak-stack/auth

Typed Effect contracts, server authentication middleware, project authorization primitives, and React and Effect UI HTML components for Krakstack Auth.

## Install

```bash
bun add @krak-stack/auth @krak-stack/registry effect cn
```

For React, also install the React peers and configure the registry's `@/components/ui` alias for your shadcn components:

```bash
bun add react react-dom @base-ui/react @tanstack/react-router @tanstack/react-virtual class-variance-authority input-otp lucide-react
```

React is optional for HTML and server consumers.

### Entry points

Choose a narrow package subpath for the runtime boundary:

| Entry point | Purpose |
| --- | --- |
| `@krak-stack/auth` | Shared SDK exports, including `resolveSignIn` and `assetUrl` |
| `@krak-stack/auth/server` | Proxy, `AuthMiddleware`, `AuthService`, `ActorRequired`, and policies |
| `@krak-stack/auth/<feature>/html` | Effect UI provider, forms, account controls, and UI permission helpers |
| `@krak-stack/auth/<feature>/react` | React provider, forms, account controls, and UI permission helpers |
| `@krak-stack/auth/oauth/authorization` | OAuth authorization query helper |
| `@krak-stack/auth/access` | Typed project access definitions |
| `@krak-stack/registry/access` | Shared actor context and policy helpers |
| `@krak-stack/auth/api` | Combined Effect HttpApi contracts |
| `@krak-stack/auth/auth` | Browser authentication HttpApi group and schemas |
| `@krak-stack/auth/schema` | Shared schemas |
| `@krak-stack/auth/admin` | Administrative API contract |
| `@krak-stack/auth/extra` | Browser-facing extra API contract |

For example, import `Signin` from `@krak-stack/auth/signin/react` or `SigninLive` from `@krak-stack/auth/signin/html`. In Effect UI, `MembersTable` emits
`ActionRequested` for host-managed actions and `MemberRolesForm` emits `Submit`
with the selected roles. For Auth-managed organizations, use
`OrganizationMembersTable` and `OrganizationMemberRolesForm`.

## Effect UI HTML

Import the SDK stylesheet in your Tailwind entry point:

```css
@import "tailwindcss";
@import "@krak-stack/auth/tailwind.css";
```

Wrap your routes in `KrakstackAuthProvider` and apply `provideAuth` to the host.
The provider reads the enclosing `KrakstackProvider` locale unless you pass
`locale`. The host handles navigation and persists account language changes.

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

See [Auth pages](https://auth.krakstack.net/en/docs/auth-pages) for sign-in, verification, and password reset.

## Server Configuration

Server clients use:

```env
KRAKSTACK_AUTH_URL=https://auth.example.com
KRAKSTACK_AUTH_SERVICE_API_KEY=server_only_secret
```

`AuthClientConfig` accepts explicit `baseUrl` and redacted `apiKey` overrides. Never expose the service key through a `VITE_*` variable.

```ts
import { AuthService } from "@krak-stack/auth/server";
import { Effect } from "effect";

const program = Effect.gen(function* () {
  const auth = yield* AuthService;
  return yield* auth.requireUserOrganization();
});
```

Use `AuthMiddleware.layer()` to provide request headers and configuration in an Effect HttpApi application. See the [middleware guide](https://auth.krakstack.net/en/docs/middleware).

### Auth webhooks

`AuthMiddleware.layer({ onDeleteUser, onDeleteOrganization })` requires both cleanup callbacks; there is no opt-out or default
successful cleanup. The SDK automatically mounts `POST /api/webhooks/auth`.
Every consuming project supplies only its application-specific SQL cleanup:

```ts
import { AuthMiddleware } from "@krak-stack/auth/server";
import { Layer } from "effect";

const authentication = AuthMiddleware.layer({
  onDeleteUser: ({ userId }) => eraseLocalUserData(userId),
  onDeleteOrganization: ({ organizationId }) =>
    eraseLocalOrganizationData(organizationId),
  // Optional: handle other Auth events. Validate event-specific data here.
  onWebhook: (webhook) => handleOtherAuthEvent(webhook),
}).pipe(Layer.provide(databaseLayer));
```

Set server-only `KRAKSTACK_AUTH_WEBHOOK_SECRET` (at least 32 characters) and
`VITE_KRAKSTACK_AUTH_PROJECT_ID`, or pass explicit `webhookSecret: Redacted<string>` and
`projectId` options. Missing/invalid configuration fails setup. The cleanup must
use the same SQL pool as the receiver; it executes in the receipt transaction.
Do not perform external side effects or launch unawaited work in the callback.

The middleware uses `WebhooksReceiver` from `@krak-stack/registry/webhooks`.
Receiver migrations create only deduplication receipts, not delivery tables or
workers. Signed `user.deletion_requested` envelopes have data
fields `projectId`, `userId`, and `scope: "account"`. Requests are
HMAC-authenticated, project-validated, limited to 16 KiB, and acknowledged only
after commit. The timestamp window is five minutes. Duplicates return 204;
changed content under the same signed `webhook-id` returns 409.
`organization.deletion_requested` routes validated data (
`projectId`, `organizationId`, `scope: "organization"`) to `onDeleteOrganization`.
Neither deletion event routes to `onWebhook`. Other
events retain their event-specific JSON data and route to `onWebhook`; without a
handler they return 400, never a successful acknowledgement. Cleanup failures
roll back the receipt and return 500 so delivery can retry.

Signatures cover `${webhookId}.${timestamp}.${rawBody}`. Upgrade sender and receiver
together: legacy signatures over only timestamp/body are rejected. Neither `requestId`
nor `version` is required in webhook data.

Explicitly schedule `WebhooksReceiver.cleanup()` for receipts older than 30 days;
handlers must remain idempotent after expiry. Central Auth uses Better Auth's
native delete-user flow and durably notifies connected projects after the user
has been removed. Configure the project's **Webhook URL** and copy its **Signing
secret** into the receiving server. Platform admins and organization owners must
transfer their roles before self-deleting. This does not guarantee that a project's
callback covers all personal data. Inventory invitations, logs, exports,
processors, and backups before claiming complete erasure. Use
`@krak-stack/registry` `0.1.61` or later and upgrade sender and receiver together.
Account and organization deletion controls are temporarily hidden in production
builds, including admin organization deletion. Central Auth also rejects user
deletion (including admin removal) and organization deletion on the server unless
`NODE_ENV` is explicitly `development` or `test`. Missing configuration fails closed.
Webhook receivers remain available independently of this deletion rollout gate.

**Français :** `AuthMiddleware.layer({ onDeleteUser, onDeleteOrganization })` exige les deux fonctions de nettoyage et monte la route de
réception automatiquement. Chaque projet doit fournir son nettoyage SQL et le
secret de signature côté serveur ; une configuration absente empêche le
démarrage. Le reçu et le nettoyage sont validés dans la même transaction.
Un doublon retourne 204, un conflit de contenu 409 et un échec de nettoyage 500.
La réception seule ne démarre aucun travailleur d’envoi. Planifier le nettoyage
des reçus après 30 jours et conserver un traitement idempotent. Le parcours de
suppression central utilise Better Auth et notifie les projets après suppression
de l’utilisateur. Configurez l’URL du webhook et son secret de signature dans le
projet. Les administrateurs de plateforme et propriétaires d’organisation doivent
d’abord transférer leurs rôles. `onDeleteUser` reçoit les données validées de suppression du compte ;
`onDeleteOrganization` reçoit celles de suppression de l’organisation.
Le gestionnaire facultatif `onWebhook` reçoit les
autres événements avec leurs données JSON ; sans gestionnaire, ils retournent 400.
La déduplication utilise l’en-tête `webhook-id` signé. Aucun `requestId` n’est requis dans les données.
La signature couvre `${webhookId}.${timestamp}.${rawBody}`. Mettre à jour les deux côtés ensemble :
les anciennes signatures sont refusées. Aucun champ `version` n’est requis dans les données.
Ce mécanisme ne garantit pas, à lui seul, la conformité ou l’effacement complet.
Utilisez `@krak-stack/registry` `0.1.61` ou une version ultérieure et mettez à jour les deux côtés ensemble.
Les commandes de suppression de compte et d’organisation, y compris dans l’administration,
sont temporairement masquées en production. Le serveur central refuse également la
suppression d’utilisateur (y compris par un administrateur) et d’organisation sauf si
`NODE_ENV` vaut explicitement `development` ou `test`. Les récepteurs de webhooks
restent disponibles indépendamment de cette restriction.

`AuthMiddleware` also annotates request logs and spans with verified user,
organization, and actor IDs using its existing session lookup. Missing sessions
are anonymous; auth service failures are not silently treated as anonymous.
`ActorRequired` remains responsible for project authorization and `CurrentActor`.

For plain `HttpRouter` routes, use the same authentication through
`AuthMiddleware.routerLayer()`. For example, browser Events ingestion can inherit
verified identity without an `Events.layer({ identity })` callback:

```ts
import { AuthMiddleware } from "@krak-stack/auth/server";
import { HttpApiOtlp } from "@krak-stack/registry/opentelemetry/api";
import { Events } from "@krak-stack/registry/events";
import { Layer } from "effect";

const telemetry = HttpApiOtlp.layer.pipe(
  Layer.provide(AuthMiddleware.routerLayer({ paths: ["/api/otel/v1/logs"] })),
  Layer.provide(Events.ingestionLayer),
  Layer.provide(eventsLayer),
);
```

Here `eventsLayer` is the configured Events layer, with SQL provided when
persistence is needed. `paths` limits auth lookup to the listed URL pathnames;
without it, the middleware covers every route it is provided to. The router
adapter uses the same auth configuration and organization-impersonation policy
as `AuthMiddleware.layer()`. It does not grant permissions or provide `CurrentActor`.

## MCP OAuth

Keep the OAuth provider and its database in KrakStack Auth. Consumer projects
provide resource discovery and verify resource-bound access tokens:

```ts
import { AuthMiddleware, McpAuth } from "@krak-stack/auth/server";

const oauth = {
  issuer: "https://learning.example.com/api/auth",
  resource: "https://learning.example.com/api/mcp",
  jwksUrl: "https://learning.example.com/api/auth/jwks",
  requiredScopes: ["mcp:read"],
  scopesSupported: ["mcp:read", "mcp:write", "offline_access"],
  challengeScopes: ["mcp:read", "mcp:write", "offline_access"],
};

// Add this beside the existing MCP routes.
const metadata = McpAuth.metadataLayer(oauth);
// Provide this middleware to the MCP transport layer.
const mcpAuthentication = McpAuth.middleware(oauth).layer;
// Add `oauth` to the existing AuthMiddleware.layer({ ... }) configuration.
```

Expose `/.well-known/$` to the HTTP router too. `McpAuth.discoveryRequest(request,
oauth)` accepts supported resource-metadata paths and rewrites the RFC 8414
authorization-server metadata path to the existing `/api/auth/*` proxy. It
returns `undefined` for unrelated paths. This helper assumes the consumer hosts
the issuer through its authenticated auth proxy; an independently hosted issuer
serves its own authorization metadata.

Use `OAuthConsentLive` from `@krak-stack/auth/oauth-consent/html` on `/consent`.
Pass `readConsentAuthorization(location.search)` as `authorization`. Handle
`Navigate` in the host to open the provider-validated callback. Do not put consent under a
guest-only layout. Guest-only sign-in guards should preserve authorization
requests identified by `getOAuthAuthorizationQuery(location.search)`.
Provide the optional `messages.permissions` map to show translated permission
titles/descriptions instead of OAuth scope codes. Unknown scopes remain visible.
Keep app branding and locale switching in the shared auth-page layout.

Deployment prerequisites:

- Register the consumer host as an active project domain and authorize its
  existing service key to proxy that project.
- In **Project → Settings → MCP**, enter the exact endpoint URL and enable it.
  Choose **Read and write** under **Access** to allow `mcp:write`, or **Read only**
  to restrict delegation. This persists the resource and automatically enables
  PKCE-protected client registration. No MCP
  environment variable or auth restart is required. The endpoint's host must
  belong to an active domain of this project.
- Alternatively, pre-register each agent's OAuth client with its exact callback, PKCE enabled,
  `mcp:read offline_access` scopes, and a link to the resource. The admin client
  creation payload accepts `resources`, `publicClient`, and `nativeClient`.
  Public clients use no client secret; native clients support loopback callbacks.
- Configure that client ID in the MCP client when using pre-registration.
  The provider advertises anonymous DCR on the configured endpoint's host only.
  New clients are linked only to that MCP resource and require PKCE. Scopes
  restrict delegated access; they never elevate the authenticated user's role
  or permissions. Clients must still obtain user
  consent. Loopback HTTP callbacks without an explicit application type are
  classified as native; HTTPS callbacks keep the provider's web-client policy.
  Registration is rate-limited per auth instance; enforce shared ingress limits
  for multi-instance deployments. Other auth hosts keep DCR disabled.
- Deploy the provider changes before connecting clients. The provider disables
  session-JWT issuance at `/token` and binds MCP grants to the user's active
  organization at consent. Existing identity-only tokens are not MCP tokens.

Bearer tokens take precedence over cookies and API keys and never downgrade on
failure. Verification checks the signature, issuer, audience, expiry, access-token
type, authorized client, scopes, and consented organization. The SDK rechecks
membership and user bans and ignores caller-supplied organization overrides.
`ActorRequired` continues to enforce ordinary tenant roles and domain policies.
OAuth API requests default to GET/HEAD only; explicitly configure `allowedMethods`
before exposing mutations. Non-GET/HEAD requests additionally require `mcp:write`
(override with `writeScope` for a different scope vocabulary), and normal user
authorization still applies. Project settings do not automatically expose new
tools or API methods in consumer applications. MCP transport POSTs
are authenticated separately and do not grant write access to the API.

Disabling or changing the endpoint disables its previous OAuth resource and
removes client/resource links. Clients must reconnect. Auth re-reads policy and
domain ownership on each request, so cached instances cannot keep advertising a
disabled configuration. Apply database migration 4 before deploying this feature.

This integration currently accepts bearer JWT access tokens, not opaque or
DPoP-bound tokens. JWT verification is local: revoking a grant does not immediately
invalidate an already-issued JWT before expiry. Keep access-token lifetimes short;
refresh and grant revocation remain provider-owned.

## Authorization

Define project permissions with `defineProjectAccess`, resolve actors with `ActorRequired`, and enforce backend policies with `withPolicy`. Frontend permission helpers control presentation only.

`AuthMiddleware` annotates the current span, child spans and handler logs with verified attribution:

| Attribute                  | User session                           | User-owned API key         | Organization-owned API key |
| -------------------------- | -------------------------------------- | -------------------------- | -------------------------- |
| `app.actor.type`           | `user`                                 | `user`                     | `organization`             |
| `app.actor.id`             | User ID                                | Owner user ID              | Owner organization ID      |
| `app.auth.method`          | `session`                              | `api_key`                  | `api_key`                  |
| `app.auth.credential.id`   | Omitted                                | API-key record ID          | API-key record ID          |
| `app.auth.impersonator.id` | Initiating admin ID when impersonating | Omitted                    | Omitted                    |
| `user.id`                  | User ID                                | Owner user ID              | Omitted                    |
| `user.roles`               | Organization roles                     | Owner's organization roles | Empty array                |
| `organization.id`          | Active organization ID                 | Active organization ID     | Owner organization ID      |

`user.id` and `user.roles` follow OpenTelemetry user semantic conventions. Roles are added by `ActorRequired`, not session-only router middleware. Names, photos, email addresses, API-key values, and session tokens are not emitted. OTel defines `user.name` as login/username and `user.full_name` as full name; neither is needed for attribution here. The `app.actor.*`, `app.auth.*` and existing `organization.id` fields are application conventions. The public authorization model still uses `type: "apiKey"`, but telemetry identifies its owning user or organization as the responsible principal and records the key separately as a credential. This replaces the previous `app.actor.owner.*` fields and API-key actor IDs; telemetry consumers must migrate together with the SDK. Audit consumers resolve current names/photos from organization membership for display, rather than copying them into logs. MCP and AI execution context belongs to the respective integration layers and does not replace the authenticated actor.

Auth-owned user, organization and actor annotations replace the inherited set,
preventing stale user/API-key owner attribution. Unrelated request, MCP and agent
context is preserved, and scoped log/child-span context is restored afterward.
Stale fields on an already-created current span are cleared to empty strings
because the tracer interface has no attribute-removal method; handler logs and
new child spans omit those fields entirely.

`ActorRequired` resolves the project actor, enforces actor constraints, and provides
`CurrentActor`. It adds `user.roles` to logs and spans from the verified active
organization membership, not the global user role. Events recorded in the handler
retain that role snapshot even after membership changes. Session-only router
middleware does not look up roles. When supplying `AuthService` directly without
`AuthMiddleware`, only the verified roles are added; session profile/actor
attribution still requires `AuthMiddleware`.

See the [RBAC guide](https://auth.krakstack.net/en/docs/rbac).
