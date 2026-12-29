import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import {
  WebhookDeliveryQuerySchema,
  WebhookDeliveryTable as Table,
} from "@krak-stack/registry/webhook-delivery-table/html";
import { table, type SelfContainedTable } from "@/components/registry-table";
import { readSearch, replaceSearch } from "@/components/table-search";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope, ProjectScope } from "@/api-client";
import { m } from "@/paraglide/messages";
import { getLocale, localizeHref } from "@/paraglide/runtime";
import { SiteRoute } from "@/router";
import { failed, loading } from "@/components/fields";
import { ListProjectWebhookDeliveries, ListProjectWebhooks } from "..";

const summaries = {
  query: ListProjectWebhooks,
  args: ({ props }: { props: typeof Scope.Type }) => ({ scopeKey: props.scopeKey }),
  restore: false,
  dropPrevious: true,
} as const;
export const Webhooks = Html.component({
  name: "Webhooks",
  props: Scope,
  model: Schema.Null,
  message: Schema.String,
  queries: { summaries },
  restore: false,
}).make({
  init: () => null,
  update: ($, projectId) =>
    $.run(
      Router.push(
        SiteRoute,
        SiteRoute.Deliveries({
          params: { projectId, locale: getLocale() },
        }),
      ).pipe(Command.asNoop),
    ),
  view: (h) =>
    AsyncResult.match(h.queries.summaries, {
      onInitial: () => loading(h),
      onFailure: () => failed(h, m.webhooks_load_error()),
      onSuccess: ({ value }) =>
        h.section.class("grid gap-4").children(
          SidebarPageHeader(h, {
            props: { title: m.project_webhook_title(), description: m.webhooks_description() },
          }),
          table(
            h,
            "webhooks",
            m.project_webhook_title(),
            { name: m.project(), url: m.project_webhook_url(), status: m.webhooks_status() },
            value.map((row) => ({
              id: row.projectId,
              label: row.projectName,
              cells: {
                name: row.projectName,
                url: row.url ?? m.webhooks_not_configured(),
                status: row.enabled ? m.webhooks_enabled() : m.webhooks_disabled(),
              },
            })),
            (id) => id,
          ),
        ),
    }),
});
const WebhookDeliveryTable = Table as SelfContainedTable<typeof Table>;
const Query = Schema.toType(WebhookDeliveryQuerySchema);
const Message = UiSchema.TaggedEnum({ Changed: { query: Query } });
export const Deliveries = Html.component({
  name: "Deliveries",
  props: ProjectScope,
  model: Query,
  message: Message,
  restore: false,
  queries: {
    summaries,
    page: {
      query: ListProjectWebhookDeliveries,
      args: ({ model, props }) => ({ ...props, query: model }),
      dropPrevious: true,
      restore: false,
    },
  },
}).make({
  init: () => readSearch(WebhookDeliveryQuerySchema, { page: 0, pageSize: 20 }),
  update: ($, { query }) => $.set(query).run(replaceSearch(query)),
  view: (h, query) => {
    const result = h.queries.page;
    const project = AsyncResult.getOrElse(h.queries.summaries, () => []).find(
      (p) => p.projectId === h.props.projectId,
    );
    if (AsyncResult.isFailure(h.queries.summaries)) return failed(h, m.webhooks_load_error());
    if (!project)
      return AsyncResult.isInitial(h.queries.summaries)
        ? loading(h)
        : failed(h, m.webhooks_project_unavailable());
    return h.section.class("grid gap-4").children(
      (!project.url || !project.enabled) &&
        h.p.class("rounded border p-4").children(
          m.webhooks_disabled_warning(),
          " ",
          h.a
            .class("underline")
            .attr(
              "href",
              localizeHref(
                `/admin/projects/${encodeURIComponent(project.projectId)}/settings#webhooks`,
              ),
            )
            .children(m.webhooks_open_project_settings()),
        ),
      project.url &&
        AsyncResult.match(result, {
          onInitial: () => loading(h),
          onFailure: () => failed(h, m.webhooks_load_error()),
          onSuccess: ({ value }) =>
            WebhookDeliveryTable(h, {
              props: { query, entries: value.data, rowCount: value.meta.total },
              onEmit: { QueryChanged: Message.Changed, ExportRequested: () => undefined },
            }),
        }),
    );
  },
});
