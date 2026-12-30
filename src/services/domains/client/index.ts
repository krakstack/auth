import { Layer, Schema } from "effect";
import { UiHttpApi } from "effect/ui";
import { apiTarget } from "@/api-client";
import { Scope } from "@/services/admin/client/schema";
import { ServerCreateDomainPayload, ServerUpdateDomainPayload } from "@krak-stack/auth/admin";
const target = { ...apiTarget, group: "admin" } as const;
export class ListDomains extends UiHttpApi.QueryService<ListDomains>()("Auth/ListDomains", {
  ...target,
  endpoint: "listDomains",
  args: Scope,
  request: () => ({}),
  staleTime: 0,
}) {}
export class GetDomainRecords extends UiHttpApi.QueryService<GetDomainRecords>()(
  "Auth/GetDomainRecords",
  {
    ...target,
    endpoint: "getDomainRecords",
    args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
      identifier: "GetDomainRecordsArgs",
    }),
    request: ({ id }) => ({ params: { id } }),
    staleTime: 0,
  },
) {}
export class CreateDomain extends UiHttpApi.CommandService<CreateDomain>()("Auth/CreateDomain", {
  ...target,
  endpoint: "createDomain",
  args: Schema.Struct({ ...Scope.fields, payload: ServerCreateDomainPayload }).annotate({
    identifier: "CreateDomainArgs",
  }),
  request: ({ payload }) => ({ payload }),
  invalidates: () => [ListDomains],
}) {}
export class UpdateDomain extends UiHttpApi.CommandService<UpdateDomain>()("Auth/UpdateDomain", {
  ...target,
  endpoint: "updateDomain",
  args: Schema.Struct({
    ...Scope.fields,
    id: Schema.NonEmptyString,
    payload: ServerUpdateDomainPayload,
  }).annotate({ identifier: "UpdateDomainArgs" }),
  request: ({ id, payload }) => ({ params: { id }, payload }),
  invalidates: () => [ListDomains, GetDomainRecords],
}) {}
export class DeleteDomain extends UiHttpApi.CommandService<DeleteDomain>()("Auth/DeleteDomain", {
  ...target,
  endpoint: "deleteDomain",
  args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
    identifier: "DeleteDomainArgs",
  }),
  request: ({ id }) => ({ params: { id } }),
  invalidates: () => [ListDomains],
}) {}
export const domainsLayer = Layer.mergeAll(
  ListDomains.layer,
  GetDomainRecords.layer,
  CreateDomain.layer,
  UpdateDomain.layer,
  DeleteDomain.layer,
);
