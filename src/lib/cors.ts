import { Effect } from "effect";
import { HttpMiddleware, HttpRouter, HttpServerRequest } from "effect/http";
import { authOrigin } from "@/lib/domain-utils";
import { Domains } from "@/services/domains";

export const apiCors = HttpRouter.middleware(
  Domains.useSync(
    (domains) => (app) =>
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        if (!request.url.startsWith("/api/")) return yield* app;
        const origin = request.headers.origin;
        const allowed =
          !!origin &&
          (origin === authOrigin() ||
            (yield* domains.contextForRequest({
              request: yield* HttpServerRequest.toWeb(request),
            }))?.origins.includes(origin) === true);
        return yield* HttpMiddleware.cors({
          allowedOrigins: (value) => allowed && value === origin,
          allowedMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
          allowedHeaders: request.headers["access-control-request-headers"]
            ? []
            : ["Content-Type, Authorization"],
          credentials: allowed,
          maxAge: 86400,
        })(app);
      }),
  ),
  { global: true },
);
