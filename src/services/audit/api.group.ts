import { EventLogRecord, EventQuery } from "@krak-stack/registry/events/schema";
import { PaginatedResponse } from "@krak-stack/registry/query";
import {
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
  OpenApi,
} from "effect/http-api";
import { AdminAuthMiddleware } from "@/services/auth/middleware";

export const AuditApiGroup = HttpApiGroup.make("audit")
  .annotate(OpenApi.Title, "Audit log")
  .annotate(OpenApi.Description, "Search administrative audit events.")
  .add(
    HttpApiEndpoint.get("listAudit", "/admin/audit", {
      query: EventQuery,
      success: PaginatedResponse(EventLogRecord),
      error: [HttpApiError.InternalServerError],
    }).annotateMerge(
      OpenApi.annotations({
        summary: "List audit events",
        description: "Returns a page of events matching the audit query.",
      }),
    ),
  )
  .middleware(AdminAuthMiddleware);
