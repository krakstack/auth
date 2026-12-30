import { Effect, Layer, Redacted, Schema, Stream } from "effect";
import {
  context as openTelemetryContext,
  propagation,
} from "@opentelemetry/api";
import * as S3 from "@distilled.cloud/s3";
import {
  AuthService,
  AuthMiddleware,
  authProxyKeyHeader,
  type AuthSession,
} from "@krak-stack/auth/server";
import {
  Headers,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiError } from "effect/http-api";
import {
  Session as InternalSession,
  User as InternalUser,
} from "@krak-stack/auth/schema";

import { BetterAuthRequest } from "@/services/auth/better-auth-request";
import { handleProjectOAuth } from "@/services/auth/project-oauth";
import { metadataRoutes } from "./metadata.server";
import { HttpApiOtlp } from "@krak-stack/registry/opentelemetry/api";
import { Events } from "@krak-stack/registry/events";
import { s3Bucket } from "@/services/s3/config";

const organizationImpersonationAllowedAuthPaths = [
  { method: "GET", path: "/api/auth/get-session" },
  { method: "GET", path: "/api/auth/project-config" },
  { method: "POST", path: "/api/auth/verify-api-key" },
  { method: "POST", path: "/api/auth/admin/stop-impersonating" },
  { method: "GET", path: "/api/auth/ok" },
  { method: "POST", path: "/api/auth/sign-out" },
] as const;
const getLocalAuthSession = Effect.gen(function* () {
  const betterAuth = yield* BetterAuthRequest;
  return yield* Effect.tryPromise({
    try: () => betterAuth.api.getSession({ headers: betterAuth.headers }),
    catch: () => new HttpApiError.Unauthorized({}),
  }).pipe(
    Effect.flatMap(
      Schema.decodeUnknownEffect(
        Schema.NullOr(
          Schema.Struct({
            session: InternalSession,
            user: InternalUser,
          }),
        ),
      ),
    ),
    Effect.mapError(() => new HttpApiError.Unauthorized({})),
    Effect.map((session): AuthSession | null =>
      session
        ? {
            ...session,
            isSuperAdminImpersonation: false,
            authMethod: { type: "cookie" },
          }
        : null,
    ),
  );
});

const localAuthServiceLayer = Layer.effect(
  AuthService,
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const authService = yield* AuthService;
    const betterAuth = yield* BetterAuthRequest.pipe(
      Effect.provide(BetterAuthRequest.make(request)),
    );

    return {
      ...authService,
      getSession: () =>
        getLocalAuthSession.pipe(
          Effect.provideService(BetterAuthRequest, betterAuth),
        ),
    };
  }),
).pipe(
  Layer.provide(
    AuthService.layer({ apiKey: Redacted.make("local-session-lookup") }),
  ),
);
const runAuthHandler = Effect.gen(function* () {
  const authRequest = yield* BetterAuthRequest;
  const parentContext = propagation.extract(
    openTelemetryContext.active(),
    Object.fromEntries(authRequest.headers),
  );
  return yield* Effect.tryPromise({
    try: () =>
      openTelemetryContext.with(
        parentContext,
        async () =>
          (await handleProjectOAuth(authRequest.request, authRequest.auth)) ??
          authRequest.handler(authRequest.request),
      ),
    catch: () => new HttpApiError.InternalServerError({}),
  });
});

const authHandlerEffect = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const pathname = new URL(request.url, "http://localhost").pathname;
  const allowsOrganizationImpersonation =
    organizationImpersonationAllowedAuthPaths.some(
      (route) => route.method === request.method && route.path === pathname,
    );

  // Authenticate the proxy once. The guard and the handler use the same
  // restored request, so they don't both consume quota and lock the key row.
  return yield* Effect.gen(function* () {
    if (!allowsOrganizationImpersonation) {
      const session = yield* getLocalAuthSession.pipe(
        Effect.catchTag("Unauthorized", () => Effect.succeed(null)),
      );
      if (session?.session.impersonatedByOrganizationId) {
        return HttpServerResponse.empty({ status: 403 });
      }
    }

    return HttpServerResponse.fromWeb(yield* runAuthHandler);
  }).pipe(Effect.provide(BetterAuthRequest.make(request)));
}).pipe(
  Effect.catchTag("Unauthorized", () =>
    Effect.succeed(
      HttpServerResponse.jsonUnsafe({ error: "Unauthorized" }, { status: 401 }),
    ),
  ),
  Effect.catch((error) =>
    Effect.logError("[HTTP] auth handler failed:", error).pipe(
      Effect.as(
        HttpServerResponse.jsonUnsafe(
          { error: "Internal server error" },
          { status: 500 },
        ),
      ),
    ),
  ),
);

const logoContentType = (path: string) => {
  if (path.endsWith(".svg")) return "image/svg+xml";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
};

const logoAssetHandlerEffect = Effect.gen(function* () {
  const serverRequest = yield* HttpServerRequest.HttpServerRequest;
  const request = yield* HttpServerRequest.toWeb(serverRequest);
  const pathname = new URL(request.url).pathname;
  const prefix = pathname.startsWith("/api/auth/assets/")
    ? "/api/auth/assets/"
    : "/api/assets/";
  const path = decodeURIComponent(pathname.slice(prefix.length));

  if (!path.startsWith("logos/") || path.includes("..")) {
    return HttpServerResponse.jsonUnsafe({}, { status: 404 });
  }

  const bucket = yield* s3Bucket;
  const { Body } = yield* S3.getObject({ Bucket: bucket, Key: path });

  return HttpServerResponse.stream(Body ?? Stream.empty, {
    headers: {
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Type": logoContentType(path),
    },
  });
});

export const diagnostics = HttpApiOtlp.layer.pipe(
  Layer.provide(
    AuthMiddleware.routerLayer({
      paths: ["/api/diagnostics/events"],
      authLayer: localAuthServiceLayer,
    }),
  ),
  Layer.provide(Events.ingestionLayer),
);

export const authRoutes = Layer.mergeAll(
  metadataRoutes,
  HttpRouter.add("*", "/api/auth/*", authHandlerEffect),
  HttpRouter.add("GET", "/api/assets/*", logoAssetHandlerEffect),
  HttpRouter.add("GET", "/api/auth/assets/*", logoAssetHandlerEffect),
  Layer.succeed(Headers.CurrentRedactedNames, [
    "authorization",
    "cookie",
    "set-cookie",
    "x-api-key",
    authProxyKeyHeader,
  ]),
);
