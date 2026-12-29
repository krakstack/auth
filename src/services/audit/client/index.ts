import { Layer, Schema } from "effect";
import { UiHttpApi } from "effect/ui";
import { adminTarget, Scope } from "@/api-client";
import { EventQuery } from "@krak-stack/registry/events/schema";
const target = { ...adminTarget, group: "audit" } as const;
export class ListAudit extends UiHttpApi.QueryService<ListAudit>()("Auth/ListAudit", {
  ...target,
  endpoint: "listAudit",
  args: Schema.Struct({ ...Scope.fields, query: EventQuery }).annotate({
    identifier: "ListAuditArgs",
  }),
  request: ({ query }) => ({ query }),
  staleTime: 0,
}) {}
export const auditLayer = Layer.mergeAll(ListAudit.layer);
