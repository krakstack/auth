# Krakstack Auth

Self-hosted identity infrastructure built with Better Auth, PostgreSQL, and Effect UI. Krakstack Auth centralizes credentials, sessions, users, organizations, OAuth clients, API keys, two-factor authentication, project branding, and custom auth domains.

Krakstack Auth is self-hosted software. There is no managed cloud service or public customer administration service at `auth.krakstack.net`; that host serves the project documentation and the maintainer's own instance.

## Documentation

The canonical documentation is available at [auth.krakstack.net/en/docs](https://auth.krakstack.net/en/docs):

- [Application quickstart](https://auth.krakstack.net/en/docs/quickstart)
- [Choose an integration](https://auth.krakstack.net/en/docs/setup)
- [Architecture and trust boundaries](https://auth.krakstack.net/en/docs/architecture)
- [Self-hosting](https://auth.krakstack.net/en/docs/self-hosting)
- [Configuration reference](https://auth.krakstack.net/en/docs/configuration)
- [SDK exports](https://auth.krakstack.net/en/docs/sdk)
- [API reference](https://auth.krakstack.net/en/docs/api-reference)
- [RBAC](https://auth.krakstack.net/en/docs/rbac)
- [Security](https://auth.krakstack.net/en/docs/security)

French documentation is available at [auth.krakstack.net/fr/docs](https://auth.krakstack.net/fr/docs).

## Integration Boundaries

Krakstack Auth supports three application boundaries:

| Boundary             | Intended use                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| Same-origin proxy    | Recommended for first-party Web applications                                                     |
| OAuth/OIDC           | Confidential server-backed Web clients using authorization code, PKCE, and `client_secret_basic` |
| Custom auth hostname | Branded central authentication routed through a registered domain                                |

Consumer applications remain responsible for resource authorization and tenant-scoped database access. Authentication establishes an actor; it does not authorize application records.

## Deployment Status

For local Docker hosting and automated application registration through the existing admin APIs, see the [Alchemy provider](packages/sdk/ALCHEMY.md). Connect to an onboarded server using an admin login or build an image from this checkout for generated admin key support. The browser uses the current origin for Auth and receives the admin organization ID from the server. Provide `VITE_KRAKSTACK_AUTH_ORGANIZATION_ID` at runtime. Logo storage requires S3 credentials only when used.

## Source Development

Start Docker and install dependencies with Bun 1.5.0. No `.env` or manual migration is required. On a fresh development database, use `LOCAL_ADMIN_EMAIL` once to create your local administrator:

```bash
bun install --frozen-lockfile
LOCAL_ADMIN_EMAIL=admin@example.test bun run dev
```

Alchemy prompts for a password and creates the administrator, credential and organization membership in one transaction. This setup never promotes existing users or resets passwords. On subsequent starts use `bun run dev`. Register each application domain through its project or `KrakstackAuth.App`.

**Upgrading:** Existing deployments must copy their current session signing secret to `APP_SECRET` unchanged to preserve sessions and encrypted SSO credentials. If the previous `APP_SECRET` was different, analytics identifiers will change.

[Alchemy](alchemy.run.ts) runs Auth from source at [localhost:3001](http://localhost:3001), generates a stable `APP_SECRET`, and starts PostgreSQL 18 on `127.0.0.1:15434`. Use `PORT=3101 bun run dev` if port 3001 is occupied. Point consuming applications at the same Auth origin. Admin access requires an administrator and organization. Set `VITE_KRAKSTACK_AUTH_ORGANIZATION_ID` to the organization ID if it differs from `local`.

The `KrakStackAuthDev` stack is independent of any existing Docker Auth server. Stopping Vite leaves PostgreSQL running. Keep `.alchemy/` private. `bun alchemy destroy --stage local` deletes this development database and its generated secrets. See `.env.example` for optional integrations and manual deployments.

| Command                   | Purpose                                      |
| ------------------------- | -------------------------------------------- |
| `bun run dev`             | Start the development server on port `3001`  |
| `bun run build`           | Build the SDK and application                |
| `bun run test`            | Run Vitest                                   |
| `bun check`               | Check TypeScript                             |
| `bun run lint`            | Run Oxlint                                   |
| `bun fmt`                 | Format with Bun's built-in formatter         |
| `bun run auth:generate`   | Generate reference Better Auth SQL in `tmp/` |
| `bun run db:migrate`      | Apply Effect SQL migrations                  |
| `bun run db:migrate:test` | Apply migrations to `TEST_DATABASE_URL`      |
| `bun run db:adopt`        | Verify and adopt an existing database        |
| `bun run db:adopt:test`   | Verify and adopt `TEST_DATABASE_URL`         |

`bun run test` starts a temporary PostgreSQL database on a free loopback port, migrates it and supplies `TEST_DATABASE_URL` to the existing tests. Each run uses its own Alchemy stage and tears it down on exit. The manual migration and adoption commands still require explicit connection URLs.

### SDK releases

SDK versions and changelogs are managed with Changesets. Run `bun run changeset`
with SDK changes, then use `bun run version:packages` when preparing a release.
Merging a stable SDK version bump to `main` publishes it to npm automatically.
See the [SDK release workflow](.changeset/README.md).

### Database migrations

Migrations use `PgMigrator` in `src/db/migrate.ts`. Add new numbered Effect migrations in `src/db/migrations/` and register them in the loader. `bun run start` runs migrations before starting the production server.

Fresh databases use `src/db/migrations/0001_initial.sql`. Existing databases require
explicit verified adoption; startup never trusts a Drizzle timestamp or replays old
SQL. Follow the [database adoption runbook](docs/database-adoption.md), including
databases already marked `(1, 'legacy')` by the previous Effect bridge.

The migration ID/name `1_legacy` is retained solely for compatibility with existing
Effect ledgers. Its fresh-install implementation now creates the current schema
directly. Historical SQL is removed from the source tree and remains available in
Git history. Deploy the migration scripts and SQL files alongside the built app.
Treat `auth:generate` output as a reference for reviewed Effect migrations, not as
an application migration.

## Stack

| Layer        | Technology                         |
| ------------ | ---------------------------------- |
| Runtime      | Bun                                |
| Application  | Effect UI HTML and Vite            |
| Identity     | Better Auth and OAuth Provider     |
| Services     | Effect and Effect HttpApi          |
| Database     | PostgreSQL and Effect SQL          |
| Styling      | Tailwind CSS, KrakStack, effectcn  |
| Localization | Paraglide.js and Inlang            |
