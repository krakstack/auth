import { Effect, Layer, Redacted, Schema } from "effect";
import { Command, UiHttpApi } from "effect/ui";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { FrontendApi } from "@/api";
import { adminTarget, Scope, AdminApiClient } from "@/api-client";
import { DashboardStatsQuery, AdminUpdateApiKeyPayload } from "@krak-stack/auth/admin";
const target = { ...adminTarget, group: "admin" } as const;
export class DashboardStats extends UiHttpApi.QueryService<DashboardStats>()(
  "Auth/DashboardStats",
  {
    ...target,
    endpoint: "dashboardStats",
    args: Schema.Struct({ ...Scope.fields, query: DashboardStatsQuery }).annotate({
      identifier: "DashboardStatsArgs",
    }),
    request: ({ query }) => ({ query }),
    staleTime: 0,
  },
) {}
export class ListApiKeys extends UiHttpApi.QueryService<ListApiKeys>()("Auth/ListApiKeys", {
  ...target,
  endpoint: "listApiKeys",
  args: Scope,
  request: () => ({}),
  staleTime: 0,
}) {}
export class UpdateApiKey extends UiHttpApi.CommandService<UpdateApiKey>()("Auth/UpdateApiKey", {
  ...target,
  endpoint: "updateApiKey",
  args: Schema.Struct({
    ...Scope.fields,
    id: Schema.NonEmptyString,
    payload: AdminUpdateApiKeyPayload,
  }).annotate({ identifier: "UpdateApiKeyArgs" }),
  request: ({ id, payload }) => ({ params: { id }, payload }),
  invalidates: () => [ListApiKeys],
}) {}
export class DeleteApiKey extends UiHttpApi.CommandService<DeleteApiKey>()("Auth/DeleteApiKey", {
  ...target,
  endpoint: "deleteApiKey",
  args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
    identifier: "DeleteApiKeyArgs",
  }),
  request: ({ id }) => ({ params: { id } }),
  invalidates: () => [ListApiKeys],
}) {}
export class ResetApiKeyRateLimit extends UiHttpApi.CommandService<ResetApiKeyRateLimit>()(
  "Auth/ResetApiKeyRateLimit",
  {
    ...target,
    endpoint: "resetApiKeyRateLimit",
    args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
      identifier: "ResetApiKeyRateLimitArgs",
    }),
    request: ({ id }) => ({ params: { id } }),
    invalidates: () => [ListApiKeys],
  },
) {}
export class EnableApiKeyRateLimit extends UiHttpApi.CommandService<EnableApiKeyRateLimit>()(
  "Auth/EnableApiKeyRateLimit",
  {
    ...target,
    endpoint: "enableApiKeyRateLimit",
    args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
      identifier: "EnableApiKeyRateLimitArgs",
    }),
    request: ({ id }) => ({ params: { id } }),
    invalidates: () => [ListApiKeys],
  },
) {}
export class DisableApiKeyRateLimit extends UiHttpApi.CommandService<DisableApiKeyRateLimit>()(
  "Auth/DisableApiKeyRateLimit",
  {
    ...target,
    endpoint: "disableApiKeyRateLimit",
    args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
      identifier: "DisableApiKeyRateLimitArgs",
    }),
    request: ({ id }) => ({ params: { id } }),
    invalidates: () => [ListApiKeys],
  },
) {}
export const KeySecret = Schema.Redacted(Schema.String, { disallowJsonEncode: true });
export class CreateServiceKey extends Command.Service<CreateServiceKey>()("Auth/CreateServiceKey", {
  args: { payload: AdminUpdateApiKeyPayload },
  success: KeySecret,
  error: Schema.Literal("failed"),
  invalidates: () => [ListApiKeys],
}) {
  static layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* HttpApiClient.make(FrontendApi);
      const { admin } = yield* AdminApiClient;
      return ({ payload }) =>
        Effect.gen(function* () {
          const { id, key } = yield* client.authExtra.createApiKey({
            payload: {
              configId: "service",
              name: payload.name ?? undefined,
              referrers: payload.referrers,
            },
          });
          yield* admin
            .updateApiKey({ params: { id }, payload })
            .pipe(
              Effect.tapError(() => admin.deleteApiKey({ params: { id } }).pipe(Effect.ignore)),
            );
          return Redacted.make(key);
        }).pipe(Effect.mapError(() => "failed" as const));
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}
export const adminLayer = Layer.mergeAll(
  CreateServiceKey.layer,
  DashboardStats.layer,
  ListApiKeys.layer,
  UpdateApiKey.layer,
  DeleteApiKey.layer,
  ResetApiKeyRateLimit.layer,
  EnableApiKeyRateLimit.layer,
  DisableApiKeyRateLimit.layer,
);
