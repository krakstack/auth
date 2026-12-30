import { Layer, Schema } from "effect";
import { UiHttpApi } from "effect/ui";
import { apiTarget } from "@/api-client";
import { Scope } from "@/services/admin/client/schema";
import { ConfigureProjectWebhook as WebhookPayload, WebhookDeliveriesQuery } from "../schema";
const target = { ...apiTarget, group: "projectWebhooks" } as const;
export class ListProjectWebhooks extends UiHttpApi.QueryService<ListProjectWebhooks>()(
  "Auth/ListProjectWebhooks",
  {
    ...target,
    endpoint: "listProjectWebhooks",
    args: Scope,
    request: () => ({}),
    staleTime: 0,
  },
) {}
export class ListProjectWebhookDeliveries extends UiHttpApi.QueryService<ListProjectWebhookDeliveries>()(
  "Auth/ListProjectWebhookDeliveries",
  {
    ...target,
    endpoint: "listProjectWebhookDeliveries",
    args: Schema.Struct({
      ...Scope.fields,
      projectId: Schema.NonEmptyString,
      query: WebhookDeliveriesQuery,
    }).annotate({ identifier: "ListProjectWebhookDeliveriesArgs" }),
    request: ({ projectId, query }) => ({ params: { projectId }, query }),
    staleTime: 0,
  },
) {}
export class GetProjectWebhook extends UiHttpApi.QueryService<GetProjectWebhook>()(
  "Auth/GetProjectWebhook",
  {
    ...target,
    endpoint: "getProjectWebhook",
    args: Schema.Struct({ ...Scope.fields, projectId: Schema.NonEmptyString }).annotate({
      identifier: "GetProjectWebhookArgs",
    }),
    request: ({ projectId }) => ({ params: { projectId } }),
    staleTime: 0,
  },
) {}
export class ConfigureProjectWebhook extends UiHttpApi.CommandService<ConfigureProjectWebhook>()(
  "Auth/ConfigureProjectWebhook",
  {
    ...target,
    endpoint: "configureProjectWebhook",
    args: Schema.Struct({
      ...Scope.fields,
      projectId: Schema.NonEmptyString,
      payload: WebhookPayload,
    }).annotate({ identifier: "ConfigureProjectWebhookArgs" }),
    request: ({ projectId, payload }) => ({ params: { projectId }, payload }),
    invalidates: () => [GetProjectWebhook, ListProjectWebhooks],
  },
) {}
export const webhooksLayer = Layer.mergeAll(
  ListProjectWebhooks.layer,
  ListProjectWebhookDeliveries.layer,
  GetProjectWebhook.layer,
  ConfigureProjectWebhook.layer,
);
