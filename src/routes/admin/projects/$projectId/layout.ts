import { Schema } from "effect";

import { AsyncResult } from "effect/reactivity";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope } from "@/api-client";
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
const tabs = ["Project", "ProjectDomains", "Deliveries", "Clients", "Settings"] as const;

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
    if (AsyncResult.isInitial(result)) return loading(h);
    if (AsyncResult.isFailure(result)) return failed(h, m.project_fetch_error());
    const project = result.value.find((row) => row.id === projectId);
    if (!project) return failed(h, m.webhooks_project_unavailable());
    return h.section.class("grid gap-6 min-w-0").children(
      SidebarPageHeader(h, { props: { title: project.name, description: projectId } }),
      h.nav
        .class("flex gap-6 overflow-x-auto border-b")
        .attr("aria-label", m.project_navigation())
        .children(
          tabs.map((key) =>
            h.a
              .attr("href", ProjectRoutes[key].href({ params: route.params }))
              .attr("aria-current", key === tab ? "page" : undefined)
              .class("py-2 whitespace-nowrap aria-current:font-semibold aria-current:border-b-2")
              .children(pages[key].label()),
          ),
        ),

      pages[tab].page(h, props, project),
    );
  },
});
