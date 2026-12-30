import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import {
  WebhookDeliveryQuerySchema,
  WebhookDeliveryTable,
} from "@krak-stack/registry/webhook-delivery-table/html";
import { DataTable } from "@krak-stack/registry/data-table/html";
import { History, TriangleAlert } from "@krak-stack/registry/lucide-effect";
import { auditEventOptions } from "@/services/audit/client/events";
import { WebhookDeliveriesQuery } from "../../schema";
import { readSearch, replaceSearch, tableDefaults, TableSearch } from "@/components/table-search";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope, ProjectScope } from "@/services/admin/client/schema";
import { m } from "@/paraglide/messages";
import { getLocale, localizeHref } from "@/paraglide/runtime";
import { SiteRoute } from "@/router";
import { failed } from "@/components/fields";
import { ListProjectWebhookDeliveries, ListProjectWebhooks } from "..";

const summaries = {
  query: ListProjectWebhooks,
  args: ({ props }: { props: typeof Scope.Type }) => ({ scopeKey: props.scopeKey }),
  restore: false,
  dropPrevious: true,
} as const;
const SummaryMessage = UiSchema.TaggedEnum({
  StateChanged: TableSearch,
  Open: { projectId: Schema.String },
});
export const Webhooks = Html.component({
  name: "Webhooks",
  props: Scope,
  model: Schema.Null,
  message: SummaryMessage,
  queries: { summaries },
  restore: false,
}).make({
  init: () => null,
  update: {
    StateChanged: ($, { state }) => $.run(replaceSearch(state)),
    Open: ($, { projectId }) =>
      $.run(
        Router.push(
          SiteRoute,
          SiteRoute.Deliveries({
            params: { projectId, locale: getLocale() },
          }),
        ).pipe(Command.asNoop),
      ),
  },
  view: (h) => {
    const result = h.queries.summaries;
    if (AsyncResult.isFailure(result)) return failed(h, m.webhooks_load_error());
    return h.section.class("flex min-h-0 flex-1 flex-col gap-6").children(
      SidebarPageHeader(h, {
        props: { title: m.project_webhook_title(), description: m.webhooks_description() },
      }),
      DataTable(h, {
        props: {
          ...tableDefaults(result),
          label: m.project_webhook_title(),
          columnDefs: [
            { id: "projectName", type: "text", headerName: m.project() },
            { id: "url", type: "text", headerName: m.project_webhook_url() },
            { id: "enabled", type: "text", headerName: m.webhooks_status() },
          ],
          rowData: AsyncResult.getOrElse(result, () => []).map((row) => ({
            id: row.projectId,
            label: row.projectName,
            cells: {
              projectName: row.projectName,
              url: row.url ?? m.webhooks_not_configured(),
              enabled:
                row.enabled === null
                  ? m.webhooks_not_configured()
                  : row.enabled
                    ? m.webhooks_enabled()
                    : m.webhooks_disabled(),
            },
            actions: [{ id: "activity", name: m.webhooks_activity(), icon: History }],
          })),
        },
        onEmit: (event) => {
          if (event._tag === "StateChanged") return event;
          if (event._tag === "RowActivated" || event._tag === "RowActionRequested")
            return SummaryMessage.Open({ projectId: event.rowId });
        },
      }),
    );
  },
});
const Query = Schema.toType(WebhookDeliveryQuerySchema);
const DeliveryPage = Html.component({
  name: "DeliveryPage",
  props: Schema.Struct({ ...ProjectScope.fields, enabled: Schema.Boolean }),
  model: Query,
  message: UiSchema.TaggedEnum({ Changed: { query: Query } }),
  restore: false,
  queries: {
    page: {
      query: ListProjectWebhookDeliveries,
      args: ({ model, props: { enabled, scopeKey, projectId } }) =>
        enabled ? { scopeKey, projectId, query: model } : undefined,
      dropPrevious: true,
      restore: false,
    },
  },
}).make({
  init: () => readSearch(WebhookDeliveriesQuery, { page: 0, pageSize: 100 }),
  update: ($, { query }) => $.set(query).run(replaceSearch(query)),
  view: (h, query) => {
    const result = h.queries.page;
    const page = AsyncResult.getOrElse(result, () => undefined);
    return WebhookDeliveryTable(h, {
      props: {
        query,
        locale: getLocale(),
        entries: page?.data ?? [],
        rowCount: page?.meta.total ?? 0,
        status: AsyncResult.isFailure(result)
          ? "error"
          : AsyncResult.isInitial(result) || result.waiting
            ? "loading"
            : "ready",
        events: auditEventOptions().filter(
          ({ value }) =>
            value === "user.deletion_requested" || value === "organization.deletion_requested",
        ),
      },
      onEmit: {
        QueryChanged: ({ query }) => ({ _tag: "Changed", query }),
        ExportRequested: () => undefined,
      },
    });
  },
});
export const Deliveries = Html.component({
  name: "Deliveries",
  props: ProjectScope,
  model: Schema.Null,
  message: Schema.Never,
  restore: false,
  queries: { summaries },
}).make({
  init: () => null,
  update: () => null,
  view: (h) => {
    const project = AsyncResult.getOrElse(h.queries.summaries, () => []).find(
      (p) => p.projectId === h.props.projectId,
    );
    if (AsyncResult.isFailure(h.queries.summaries)) return failed(h, m.webhooks_load_error());
    const pending = AsyncResult.isInitial(h.queries.summaries);
    if (!project && !pending) return failed(h, m.webhooks_project_unavailable());
    return h.section.class("flex grow flex-col gap-6").children(
      project &&
        (!project.url || !project.enabled) &&
        h.div
          .attr("role", "status")
          .class(
            "flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm",
          )
          .children(
            TriangleAlert(h, { className: "size-5 shrink-0 text-amber-600 dark:text-amber-400" }),
            h.div.class("space-y-2 font-medium").children(
              h.p.children(m.webhooks_disabled_warning()),
              h.a
                .class("underline underline-offset-4")
                .attr(
                  "href",
                  localizeHref(
                    `/admin/projects/${encodeURIComponent(project.projectId)}/settings#webhooks`,
                  ),
                )
                .children(m.webhooks_open_project_settings()),
            ),
          ),
      (pending || project?.url) && DeliveryPage(h, { props: { ...h.props, enabled: !pending } }),
    );
  },
});
