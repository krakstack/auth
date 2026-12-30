import { Docs } from "@krak-stack/registry/docs";
import {
  healthHandler,
  HealthService,
} from "@krak-stack/registry/service-health";
import { Effect, Layer } from "effect";
import { HttpApiBuilder, HttpApiScalar } from "effect/http-api";
import { SqlClient } from "effect/sql";

import { KrakstackAuthApi } from "@/api";
import { apiCors } from "@/lib/cors";
import { docsLayer } from "@/lib/docs.server";
import { LocaleMiddlewareLive } from "@/lib/localization";
import { accountDeletionRuntime } from "@/services/account-deletion/runtime.server";
import { adminHandler } from "@/services/admin/api.builder";
import { auditHandler } from "@/services/audit/api.builder";
import { nativeAuditRuntime } from "@/services/audit/layer.server";
import { authExtraHandler } from "@/services/auth/api.builder";
import { authRoutes, diagnostics } from "@/services/auth/http";
import {
  adminAuthMiddlewareLayer,
  serviceApiKeyMiddlewareLayer,
} from "@/services/auth/middleware.server";
import { BackendAuth } from "@/services/backend-auth";
import { backendAuthHandler } from "@/services/backend-auth/api.builder";
import { disposeDatabase, sqlLayer } from "@/services/database";
import { Domains } from "@/services/domains";
import { CloudflareLive } from "@/services/domains/cloudflare";
import { OAuthClients } from "@/services/oauth";
import {
  adminOAuthClientsHandler,
  publicOAuthClientsHandler,
} from "@/services/oauth/api.builder";
import { Organizations } from "@/services/organizations";
import { ProjectMcpService } from "@/services/project-mcp";
import { projectMcpHandler } from "@/services/project-mcp/api.builder";
import { Projects } from "@/services/projects";
import {
  adminProjectsHandler,
  publicProjectsHandler,
} from "@/services/projects/api.builder";
import { s3Layer } from "@/services/s3/config";
import { projectWebhooksHandler } from "@/services/webhooks/api.builder";

export const apiRoutes = Layer.mergeAll(
  HttpApiBuilder.layer(KrakstackAuthApi, {
    openapiPath: "/api/openapi.json",
  }).pipe(
    Layer.provide([
      authExtraHandler,
      publicOAuthClientsHandler,
      publicProjectsHandler,
      adminHandler,
      auditHandler,
      adminOAuthClientsHandler,
      adminProjectsHandler,
      projectWebhooksHandler,
      projectMcpHandler,
      backendAuthHandler,
      HttpApiBuilder.group(KrakstackAuthApi, "health", healthHandler),
      HttpApiBuilder.group(KrakstackAuthApi, "docs", Docs.apiHandlers),
    ]),
    Layer.provide([
      adminAuthMiddlewareLayer,
      serviceApiKeyMiddlewareLayer,
      LocaleMiddlewareLive,
    ]),
  ),
  HttpApiScalar.layer(KrakstackAuthApi, { path: "/api/docs" }),
  authRoutes,
  apiCors,
).pipe(Layer.provideMerge(diagnostics));

const databaseCheck = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`SELECT 1`;
  return HealthService.up();
}).pipe(Effect.timeout("2 seconds"));

const nativeServices = Layer.effectContext(
  Effect.acquireRelease(accountDeletionRuntime.contextEffect, () =>
    Effect.gen(function* () {
      yield* accountDeletionRuntime.disposeEffect;
      yield* nativeAuditRuntime.disposeEffect;
      yield* Effect.promise(disposeDatabase);
    }),
  ),
);

export const authServices = Layer.mergeAll(
  ProjectMcpService.layer,
  OAuthClients.layer,
  BackendAuth.layer,
  Domains.layer,
  Organizations.layer,
  Projects.layer,
  s3Layer,
  docsLayer,
  HealthService.layerWith({
    checks: { ready: [{ name: "database", check: databaseCheck }] },
  }),
  CloudflareLive,
).pipe(Layer.provideMerge(sqlLayer), Layer.provideMerge(nativeServices));
