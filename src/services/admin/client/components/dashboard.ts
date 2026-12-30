import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { StatsCard } from "@krak-stack/registry/stats-card/html";
import {
  Activity,
  Building2,
  FolderKanban,
  Globe2,
  KeyRound,
  KeySquare,
  Users,
} from "@krak-stack/registry/lucide-effect";
import { Scope } from "@/api-client";
import { failed } from "@/components/fields";
import { choice } from "@/components/choice";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";
import { ProjectStats } from "@/services/projects/client";
import { DashboardStats } from "..";
import { connections, trend } from "./charts";

const Days = Schema.Literals(["7", "14", "30", "90"]);
const Message = UiSchema.TaggedEnum({ Range: { days: Days } });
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
  init: () => "14",
  update: (_, { days }) => days,
  view: (h, days) => {
    const scoped = !!h.props.projectId;
    const result = scoped ? h.queries.project : h.queries.all;
    if (result._tag === "Failure") return failed(h, m.admin_dashboard_load_error());
    const stats = AsyncResult.getOrElse(h.queries.all, () => undefined);
    const project = AsyncResult.getOrElse(h.queries.project, () => undefined);
    const metric = (
      title: string,
      count: number | undefined,
      description: string,
      icon: typeof Users,
      path?: string,
    ) => {
      const card = StatsCard(h, {
        key: title,
        props: {
          title,
          value: count?.toLocaleString() ?? (scoped ? "…" : "..."),
          description,
          className:
            "py-6! [&>div]:px-6 [&>div:first-child]:grid [&>div:first-child]:gap-1 shadow-xs",
        },
        slots: { icon: icon(h, { className: "text-muted-foreground" }) },
      });
      return !scoped && path
        ? h.a
            .attr("href", localizeHref(`/admin/${path}`))
            .class(
              "group/card-link focus-visible:ring-ring/50 min-w-0 rounded-xl outline-none focus-visible:ring-[3px]",
            )
            .children(card)
        : card;
    };
    const range = h.div.class("w-40").children(
      choice(
        h,
        m.admin_chart_range(),
        days,
        Days.literals.map((value) => ({ value, label: m[`admin_chart_range_${value}_days`]() })),
        (days) => Message.Range({ days }),
        "range",
        true,
      ),
    );
    const panel = (
      title: string,
      description: string,
      chart: ReturnType<typeof trend<typeof Message.Type>>,
      withRange = false,
    ) =>
      h.section
        .class(
          "flex min-w-0 flex-col gap-6 overflow-hidden rounded-xl bg-card py-6 text-sm text-card-foreground shadow-xs ring-1 ring-foreground/10",
        )
        .children(
          h.header
            .class(
              `flex flex-wrap items-start justify-between gap-4 px-6${withRange ? " pb-1" : ""}`,
            )
            .children(
              h.div
                .class(withRange ? "space-y-2" : "space-y-1")
                .children(
                  h.h3.class("text-base leading-normal font-medium").children(title),
                  h.p.class("text-sm text-muted-foreground").children(description),
                ),
              withRange && range,
            ),
          h.div.class("px-6").children(chart),
        );
    return h.div.class("grid min-w-0 gap-6").children(
      !scoped &&
        SidebarPageHeader(h, {
          props: { title: m.admin_dashboard(), description: m.admin_dashboard_description() },
        }),
      h.div
        .class("grid gap-4 md:grid-cols-3")
        .children(
          metric(
            m.admin_users_title(),
            project?.users ?? stats?.totalUsers,
            scoped ? m.project_connected_users() : m.admin_registered_users(),
            Users,
            "users",
          ),
          metric(
            m.admin_organizations_title(),
            project?.organizations ?? stats?.totalOrganizations,
            scoped ? m.project_connected_organizations() : m.admin_registered_organizations(),
            Building2,
            "organizations",
          ),
          metric(
            m.admin_daily_active_users(),
            (project ?? stats)?.dailyActiveUsers,
            scoped ? m.project_dau_description() : m.admin_dau_card_description(),
            Activity,
          ),
        ),
      !scoped &&
        h.div
          .class("grid gap-4 sm:grid-cols-2 lg:grid-cols-4")
          .children(
            metric(
              m.sidebar_nav_projects(),
              stats?.totalProjects,
              m.admin_registered_projects(),
              FolderKanban,
              "projects",
            ),
            metric(
              m.sidebar_nav_domains(),
              stats?.totalDomains,
              m.admin_registered_domains(),
              Globe2,
              "projects",
            ),
            metric(
              m.sidebar_nav_api_keys(),
              stats?.totalApiKeys,
              m.admin_registered_api_keys(),
              KeySquare,
              "api-keys",
            ),
            metric(
              m.admin_oauth_clients(),
              stats?.totalOauthClients,
              m.admin_registered_clients(),
              KeyRound,
              "projects",
            ),
          ),
      !scoped &&
        h.div
          .class("flex items-center justify-between gap-3")
          .children(h.h2.class("text-lg font-semibold").children(m.admin_trends()), range),
      panel(
        m.admin_dau_chart_title(),
        scoped ? m.project_dau_chart_description() : m.admin_dau_chart_description(),
        trend(
          h,
          m.admin_dau_chart_title(),
          m.admin_daily_active_users(),
          (project ?? stats)?.dailyActiveUsersByDay ?? [],
        ),
        scoped,
      ),
      !scoped &&
        panel(
          m.admin_signups_chart_title(),
          m.admin_signups_chart_description(),
          trend(h, m.admin_signups_chart_title(), m.admin_signups(), stats?.signupsByDay ?? []),
        ),
      !scoped &&
        panel(
          m.admin_project_connections_chart_title(),
          m.admin_project_connections_chart_description(),
          connections(h, stats?.projectConnections ?? []),
        ),
    );
  },
});
