import { Events } from "@krak-stack/registry/events";
import { Effect } from "effect";
import { eventOrganizationId } from "@/services/database";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";
import { AdminApi } from "@/api";

// The audit log belongs to the instance, regardless of the caller's active organization.
export const auditHandler = HttpApiBuilder.group(
  AdminApi,
  "audit",
  (handlers) =>
    handlers.handle("listAudit", ({ query }) =>
      Effect.gen(function* () {
        const organizationId = yield* eventOrganizationId;
        const events = yield* Events;
        return yield* events.list({
          ...query,
          organizationId,
          category: "audit",
        });
      }).pipe(Effect.mapError(() => new HttpApiError.InternalServerError({}))),
    ),
);
