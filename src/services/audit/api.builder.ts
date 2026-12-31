import { Events } from "@krak-stack/registry/events";
import { Effect } from "effect";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";
import { KrakstackAuthApi } from "@/api";

// The audit log belongs to the instance, regardless of the caller's active organization.
export const auditHandler = HttpApiBuilder.group(
  KrakstackAuthApi,
  "audit",
  (handlers) =>
    handlers.handle("listAudit", ({ query }) =>
      Effect.gen(function* () {
        const events = yield* Events;
        return yield* events.list({
          ...query,
          category: "audit",
        });
      }).pipe(Effect.mapError(() => new HttpApiError.InternalServerError({}))),
    ),
);
