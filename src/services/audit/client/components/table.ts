import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import {
  AuditLogTable as Table,
  AuditLogQuerySchema,
} from "@krak-stack/registry/audit-log-table/html";
import type { SelfContainedTable } from "@/components/data-table";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope } from "@/api-client";
import { readSearch, replaceSearch } from "@/components/table-search";
import { m } from "@/paraglide/messages";
import { ListAudit } from "..";
import { auditEventOptions } from "../events";

const AuditLogTable = Table as SelfContainedTable<typeof Table>;
const Message = UiSchema.TaggedEnum({ Changed: { state: Schema.toType(AuditLogQuerySchema) } });
export const Audit = Html.component({
  name: "Audit",
  props: Scope,
  model: Schema.toType(AuditLogQuerySchema),
  message: Message,
  restore: false,
  queries: {
    page: {
      query: ListAudit,
      args: ({ props, model }) => ({ ...props, query: model }),
      restore: false,
      dropPrevious: true,
    },
  },
}).make({
  init: () => readSearch(AuditLogQuerySchema, Schema.decodeSync(AuditLogQuerySchema)({})),
  update: ($, { state }) => $.set(state).run(replaceSearch(state)),
  view: (h, state) => {
    const result = h.queries.page;
    const page = AsyncResult.getOrElse(result, () => undefined);
    return h.div
      .class("flex min-h-0 flex-1 flex-col gap-6")
      .children(
        SidebarPageHeader(h, {
          props: { title: m.audit_history_title(), description: m.audit_description() },
        }),
        AuditLogTable(h, {
          props: {
            state,
            events: auditEventOptions(),
            entries: page?.data ?? [],
            rowCount: page?.meta.total ?? 0,
            loading: result.waiting,
            error: AsyncResult.isFailure(result) ? m.audit_load_error() : undefined,
          },
          onEmit: { StateChanged: Message.Changed },
        }),
      );
  },
});
