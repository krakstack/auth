import { Layer, Schema } from "effect";
import { UiHttpApi } from "effect/ui";
import { apiTarget } from "@/api-client";
import { Scope } from "@/services/admin/client/schema";
import { CreateOAuthClientPayload, UpdateOAuthClientPayload } from "../schema";
const target = { ...apiTarget, group: "oauthClients" } as const;
export class ListOAuthClients extends UiHttpApi.QueryService<ListOAuthClients>()(
  "Auth/ListOAuthClients",
  {
    ...target,
    endpoint: "listOAuthClients",
    args: Scope,
    request: () => ({}),
    staleTime: 0,
  },
) {}
export class CreateOAuthClient extends UiHttpApi.CommandService<CreateOAuthClient>()(
  "Auth/CreateOAuthClient",
  {
    ...target,
    endpoint: "createOAuthClient",
    args: Schema.Struct({ ...Scope.fields, payload: CreateOAuthClientPayload }).annotate({
      identifier: "CreateOAuthClientArgs",
    }),
    request: ({ payload }) => ({ payload }),
    invalidates: () => [ListOAuthClients],
  },
) {}
export class UpdateOAuthClient extends UiHttpApi.CommandService<UpdateOAuthClient>()(
  "Auth/UpdateOAuthClient",
  {
    ...target,
    endpoint: "updateOAuthClient",
    args: Schema.Struct({
      ...Scope.fields,
      clientId: Schema.NonEmptyString,
      payload: UpdateOAuthClientPayload,
    }).annotate({ identifier: "UpdateOAuthClientArgs" }),
    request: ({ clientId, payload }) => ({ params: { clientId }, payload }),
    invalidates: () => [ListOAuthClients],
  },
) {}
export class DeleteOAuthClient extends UiHttpApi.CommandService<DeleteOAuthClient>()(
  "Auth/DeleteOAuthClient",
  {
    ...target,
    endpoint: "deleteOAuthClient",
    args: Schema.Struct({ ...Scope.fields, clientId: Schema.NonEmptyString }).annotate({
      identifier: "DeleteOAuthClientArgs",
    }),
    request: ({ clientId }) => ({ params: { clientId } }),
    invalidates: () => [ListOAuthClients],
  },
) {}
export const oauthLayer = Layer.mergeAll(
  ListOAuthClients.layer,
  CreateOAuthClient.layer,
  UpdateOAuthClient.layer,
  DeleteOAuthClient.layer,
);
