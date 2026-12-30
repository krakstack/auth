import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
  OpenApi,
} from "effect/http-api";
import { AdminAuthMiddleware } from "@/services/auth/middleware";
import {
  ConfigureProjectWebhook,
  ProjectWebhookEndpoint,
  ProjectWebhookSummary,
  WebhookDeliveries,
  WebhookDeliveriesQuery,
} from "./schema";

export const AdminProjectWebhooksApiGroup = HttpApiGroup.make("projectWebhooks")
  .annotate(OpenApi.Title, "Project webhooks")
  .annotate(
    OpenApi.Description,
    "Configure event delivery and inspect delivery attempts.",
  )
  .add(
    HttpApiEndpoint.get("listProjectWebhooks", "/admin/webhooks", {
      success: Schema.Array(ProjectWebhookSummary),
      error: [
        HttpApiError.Unauthorized,
        HttpApiError.Forbidden,
        HttpApiError.InternalServerError,
      ],
    }).annotateMerge(
      OpenApi.annotations({
        summary: "List project webhooks",
        description: "Returns a summary of webhook settings across projects.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "listProjectWebhookDeliveries",
      "/admin/projects/:projectId/webhook/deliveries",
      {
        params: { projectId: Schema.NonEmptyString },
        query: WebhookDeliveriesQuery,
        success: WebhookDeliveries,
        error: [
          HttpApiError.Unauthorized,
          HttpApiError.Forbidden,
          HttpApiError.NotFound,
          HttpApiError.InternalServerError,
        ],
      },
    ).annotateMerge(
      OpenApi.annotations({
        summary: "List delivery attempts",
        description:
          "Returns webhook delivery history for the selected project.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "getProjectWebhook",
      "/admin/projects/:projectId/webhook",
      {
        params: { projectId: Schema.NonEmptyString },
        success: Schema.NullOr(ProjectWebhookEndpoint),
        error: [
          HttpApiError.Unauthorized,
          HttpApiError.Forbidden,
          HttpApiError.InternalServerError,
        ],
      },
    ).annotateMerge(
      OpenApi.annotations({
        summary: "Get webhook",
        description: "Returns the webhook endpoint configured for a project.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.put(
      "configureProjectWebhook",
      "/admin/projects/:projectId/webhook",
      {
        params: { projectId: Schema.NonEmptyString },
        payload: ConfigureProjectWebhook,
        success: ProjectWebhookEndpoint,
        error: [
          HttpApiError.Unauthorized,
          HttpApiError.Forbidden,
          HttpApiError.BadRequest,
          HttpApiError.NotFound,
          HttpApiError.InternalServerError,
        ],
      },
    ).annotateMerge(
      OpenApi.annotations({
        summary: "Configure webhook",
        description: "Updates the destination for project events.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.delete(
      "deleteProjectWebhook",
      "/admin/projects/:projectId/webhook/:id",
      {
        params: { projectId: Schema.NonEmptyString, id: Schema.NonEmptyString },
        error: [
          HttpApiError.Unauthorized,
          HttpApiError.Forbidden,
          HttpApiError.InternalServerError,
        ],
      },
    ).annotateMerge(
      OpenApi.annotations({
        summary: "Delete webhook",
        description:
          "Stops delivery by removing the project's webhook endpoint.",
      }),
    ),
  )
  .middleware(AdminAuthMiddleware);
