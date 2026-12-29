import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { StatsCardGroup, StatsCard } from "@krak-stack/registry/stats-card/html";
import { Chart } from "@krak-stack/registry/charts/html";
import { areaY, defineChart } from "@tanstack/charts";
import { scalePoint } from "@tanstack/charts/scales/point";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import { Scope } from "@/api-client";
import { failed, loading } from "@/components/fields";
import { choice } from "@/components/choice";
import { m } from "@/paraglide/messages";
import { ProjectStats } from "@/services/projects/client";
import { DashboardStats } from "..";

const Days = Schema.Literals(["7", "14", "30", "90"]);
const Message = UiSchema.TaggedEnum({ Range: { days: Days } });
const trend = <M>(
  h: Html.H<M>,
  title: string,
  label: string,
  data: readonly { date: string; count: number }[],
) => {
  const scale = scaleLinear().domain([0, Math.max(1, ...data.map((d) => d.count))]);
  return h.section.class("rounded-lg border p-5 min-w-0").children(
    h.h3.class("font-medium").children(title),
    Chart(h, {
      ariaLabel: title,
      height: 260,
      definition: defineChart({
        marks: [
          areaY(data, {
            x: "date",
            y1: 0,
            y2: "count",
            key: "date",
            fill: "var(--chart-1)",
            fillOpacity: 0.2,
            stroke: "var(--chart-1)",
            strokeWidth: 2,
          }),
        ],
        scales: {
          x: { scale: scalePoint<string>, axis: { ticks: { format: (v) => String(v).slice(5) } } },
          y: {
            scale,
            grid: true,
            axis: { ticks: { values: scale.ticks(5).filter(Number.isInteger) } },
          },
        },
        tooltip: {
          use: tooltip,
          items: [{ channel: "y", label, text: (p) => p.datum.count.toLocaleString() }],
        },
      }),
    }),
  );
};
export const Dashboard = Html.component({
  name: "Dashboard",
  props: Schema.Struct({ ...Scope.fields, projectId: Schema.optional(Schema.String) }),
  model: Days,
  message: Message,
  restore: false,
  queries: {
    all: {
      query: DashboardStats,
      args: ({ props, model }) =>
        props.projectId ? undefined : { scopeKey: props.scopeKey, query: { days: model } },
      restore: false,
    },
    project: {
      query: ProjectStats,
      args: ({ props, model }) =>
        props.projectId
          ? { scopeKey: props.scopeKey, id: props.projectId, query: { days: model } }
          : undefined,
      restore: false,
    },
  },
}).make({
  init: () => "30",
  update: (_, { days }) => days,
  view: (h, days) => {
    const result = h.props.projectId ? h.queries.project : h.queries.all;
    const stats = AsyncResult.getOrElse(h.queries.all, () => undefined);
    const project = AsyncResult.getOrElse(h.queries.project, () => undefined);
    const data = project ?? stats;
    if (!data)
      return result._tag === "Failure" ? failed(h, m.admin_dashboard_load_error()) : loading(h);
    const metrics: [string, number][] = [[m.admin_daily_active_users(), data.dailyActiveUsers]];
    if (stats)
      metrics.push(
        [m.admin_total_users(), stats.totalUsers],
        [m.admin_registered_organizations(), stats.totalOrganizations],
        [m.admin_total_projects(), stats.totalProjects],
        [m.admin_registered_domains(), stats.totalDomains],
        [m.admin_api_keys_title(), stats.totalApiKeys],
        [m.admin_oauth_clients(), stats.totalOauthClients],
      );
    if (project)
      metrics.push(
        [m.project_connected_users(), project.users],
        [m.project_connected_organizations(), project.organizations],
      );
    return h.div.class("grid min-w-0 gap-6").children(
      stats &&
        SidebarPageHeader(h, {
          props: { title: m.admin_dashboard(), description: m.admin_dashboard_description() },
        }),
      StatsCardGroup(h, {
        props: {},
        slots: {
          content: metrics.map(([title, value]) =>
            StatsCard(h, { key: title, props: { title, value } }),
          ),
        },
      }),
      h.div.class("max-w-52").children(
        choice(
          h,
          m.admin_chart_range(),
          days,
          Days.literals.map((value) => ({ value, label: m[`admin_chart_range_${value}_days`]() })),
          (days) => Message.Range({ days }),
        ),
      ),
      trend(h, m.admin_dau_chart_title(), m.admin_daily_active_users(), data.dailyActiveUsersByDay),
      stats && trend(h, m.admin_signups_chart_title(), m.admin_signups(), stats.signupsByDay),
      stats &&
        h.section.class("grid gap-3").children(
          h.h3.class("font-medium").children(m.admin_project_connections_chart_title()),
          stats.projectConnections.map((row) =>
            h.div.class("grid gap-1").children(
              h.strong.children(row.projectName),
              ...(
                [
                  ["users", m.admin_project_connections_users()],
                  ["organizations", m.admin_project_connections_organizations()],
                ] as const
              ).map(([key, label]) =>
                h.label
                  .class("flex gap-2 items-center")
                  .children(
                    label,
                    h.meter
                      .attr(
                        "max",
                        String(Math.max(1, ...stats.projectConnections.map((p) => p[key]))),
                      )
                      .attr("value", String(row[key])),
                    String(row[key]),
                  ),
              ),
            ),
          ),
        ),
    );
  },
});
