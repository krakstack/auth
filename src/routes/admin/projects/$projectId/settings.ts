import { m } from "@/paraglide/messages";
import { Effect } from "effect";
import { Component, Mount } from "effect/ui";
import type { Html } from "effect/ui/html";
import type { ProjectScope } from "@/services/admin/client/schema";
import type { Project } from "@/services/projects/schema";
import { ProjectForm } from "@/services/projects/client/components/form";
import { ProjectEmailEditor } from "@/services/projects/client/components/email";
import { ProjectMcpSettings } from "@/services/project-mcp/client/components/form";
import { WebhookForm } from "@/services/webhooks/client/components/form";
const ScrollToSettings = Mount.make(
  "Projects/ScrollToSettings",
  { args: {} },
  (root: HTMLElement) =>
    Effect.sync(() => {
      const section = document.getElementById(location.hash.slice(1));
      if (section && root.contains(section)) section.scrollIntoView();
      return Component.noop;
    }),
);

export const page = <M>(h: Html.H<M>, props: typeof ProjectScope.Type, project: Project) => {
  const { scopeKey } = props;
  return h.div
    .onMount(ScrollToSettings({}))
    .class("grid gap-6 min-w-0 max-w-7xl text-base [&>section]:scroll-mt-6")
    .children(
      h.section.id("project-details").children(ProjectForm(h, { props: { scopeKey, project } })),
      h.hr,
      ProjectEmailEditor(h, { props: { scopeKey, project } }),
      h.hr,
      h.section.id("webhooks").children(WebhookForm(h, { props })),
      h.hr,
      h.section.id("mcp").children(ProjectMcpSettings(h, { props })),
    );
};
export const label = m.webhooks_settings;
