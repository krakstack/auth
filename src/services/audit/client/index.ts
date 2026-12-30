import { Layer, Schema } from "effect";
import { UiHttpApi } from "effect/ui";
import { apiTarget } from "@/api-client";
import { Scope } from "@/services/admin/client/schema";
import { EventQuery } from "@krak-stack/registry/events/schema";
const target = { ...apiTarget, group: "audit" } as const;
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
