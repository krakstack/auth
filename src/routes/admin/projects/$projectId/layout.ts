import { Schema, Struct } from "effect";
import {
  Globe2,
  KeyRound,
  LayoutDashboard,
  Settings as SettingsIcon,
  Webhook,
} from "@krak-stack/registry/lucide-effect";

import { AsyncResult } from "effect/reactivity";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope } from "@/services/admin/client/schema";
import { failed, loading } from "@/components/fields";

import { m } from "@/paraglide/messages";
import { ListProjects } from "@/services/projects/client";

import { ProjectRoutes } from "@/router";
import * as Project from "./index";
import * as ProjectDomains from "./domains";
import * as Deliveries from "./webhooks";
import * as Clients from "./oauth-clients";
import * as Settings from "./settings";

const pages = { Project, ProjectDomains, Deliveries, Clients, Settings };
const icons = {
  Project: LayoutDashboard,
  ProjectDomains: Globe2,
  Deliveries: Webhook,
  Clients: KeyRound,
  Settings: SettingsIcon,
};

export const ProjectPage = Html.component({
  name: "ProjectPage",
  props: Schema.Struct({ ...Scope.fields, route: ProjectRoutes }),
  model: Schema.Null,
  message: Schema.Never,
  restore: false,
  queries: {
    projects: {
      query: ListProjects,
      args: ({ props }) => ({ scopeKey: props.scopeKey }),
      restore: false,
      dropPrevious: true,
    },
  },
}).make({
  init: () => null,
  update: () => null,
  view: (h) => {
    const { scopeKey, route } = h.props;
    const {
      params: { projectId },
      _tag: tab,
    } = route;
    const props = { scopeKey, projectId };
    const result = h.queries.projects;
    if (AsyncResult.isFailure(result)) return failed(h, m.project_fetch_error());
    const project = AsyncResult.getOrElse(result, () => []).find((row) => row.id === projectId);
    if (!project && !AsyncResult.isInitial(result))
      return failed(h, m.webhooks_project_unavailable());
    return h.section.class("flex min-h-0 min-w-0 flex-1 flex-col gap-6").children(
      SidebarPageHeader(h, {
        props: { title: project?.name ?? m.project(), description: projectId },
      }),
      h.nav
        .class("mt-2 flex shrink-0 gap-1 overflow-x-auto border-b")
        .attr("aria-label", m.project_navigation())
        .children(
          Struct.keys(pages).map((key) =>
            h.a
              .attr("href", ProjectRoutes[key].href({ params: route.params }))
              .attr("aria-current", key === tab ? "page" : undefined)
              .class(
                "inline-flex items-center gap-2 px-2 py-2 whitespace-nowrap text-sm font-medium text-muted-foreground hover:text-foreground shadow-[inset_0_-2px_transparent] aria-[current=page]:shadow-[inset_0_-2px_currentColor] aria-[current=page]:text-foreground",
              )
              .children(icons[key](h, { className: "size-4" }), pages[key].label()),
          ),
        ),

      tab === "Settings" || tab === "Project"
        ? project
          ? pages[tab].page(h, props, project)
          : loading(h)
        : h.div.attr("inert", project ? undefined : "").children(pages[tab].page(h, props)),
    );
  },
});
