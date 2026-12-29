import { Context, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { AdminApi } from "./api";

export class AdminApiClient extends Context.Service<
  AdminApiClient,
  HttpApiClient.ForApi<typeof AdminApi>
>()("Auth/AdminApiClient") {
  static layer = (baseUrl?: string) =>
    Layer.effect(this, HttpApiClient.make(AdminApi, { baseUrl })).pipe(
      Layer.provide(FetchHttpClient.layer),
    );
}
export const adminTarget = { api: AdminApi, client: AdminApiClient } as const;
export const Scope = Schema.Struct({ scopeKey: Schema.NonEmptyString }).annotate({
  identifier: "AdminScope",
});
export const ProjectScope = Schema.Struct({
  ...Scope.fields,
  projectId: Schema.NonEmptyString,
}).annotate({ identifier: "ProjectScope" });
