import { table, editActions, confirmDelete } from "@/components/registry-table";
import { Effect, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope } from "@/api-client";
import { Button } from "@/components/effectcn/button";
import { failed, loading } from "@/components/fields";
import { m } from "@/paraglide/messages";
import { getLocale, localizeHref } from "@/paraglide/runtime";
import { SiteRoute } from "@/router";

import { ListProjects, DeleteProject } from "..";
import { ProjectForm } from "./form";

const Preview = Command.make("Projects/Preview", { args: { id: Schema.String } }, ({ id }) =>
  Effect.sync(() => {
    const project = encodeURIComponent(id);
    window.open(localizeHref(`/sign-in?projectId=${project}`), "_blank", "noopener,noreferrer");
  }),
);
const Message = UiSchema.TaggedEnum({
  Toggle: {},
  Open: { id: Schema.String, action: Schema.String },
  Confirm: { id: Schema.String },
  Delete: {},
  Deleted: {},
  Failed: {},
});
export const Projects = Html.component({
  name: "Projects",
  props: Scope,
  model: Schema.Struct({ creating: Schema.Boolean, confirm: Schema.String, error: Schema.Boolean }),
  message: Message,
  restore: false,
  queries: {
    projects: {
      query: ListProjects,
      args: ({ props }) => props,
      dropPrevious: true,
      restore: false,
    },
  },
}).make({
  init: () => ({ creating: false, confirm: "", error: false }),
  update: {
    Toggle: ($) => $.evolve({ creating: !$.model.creating }),
    Open: ($, { id, action }) => {
      if (action === "preview") return $.run(Preview.make({ id }).pipe(Command.asNoop));
      const route = action === "edit" ? SiteRoute.Settings : SiteRoute.Project;
      return $.run(
        Router.push(SiteRoute, route({ params: { projectId: id, locale: getLocale() } })).pipe(
          Command.asNoop,
        ),
      );
    },
    Confirm: ($, { id }) => $.evolve({ confirm: id, error: false }),
    Delete: ($) =>
      $.run(
        DeleteProject.make({ ...$.props, id: $.model.confirm }).pipe(
          Command.match({ onSuccess: () => Message.Deleted(), onFailure: () => Message.Failed() }),
        ),
      ),
    Deleted: ($) => $.evolve({ confirm: "" }),
    Failed: ($) => $.evolve({ error: true }),
  },
  view: (h, model) =>
    h.section.class("grid gap-5").children(
      SidebarPageHeader(h, {
        props: { title: m.projects_title(), description: m.projects_description() },
        slots: {
          actions: Button(h, { onPress: Message.Toggle() }).children(
            model.creating ? m.actions_cancel() : m.project_create(),
          ),
        },
      }),
      model.creating &&
        ProjectForm(h, { props: h.props, onEmit: { Submit: () => Message.Toggle() } }),
      model.error && failed(h, m.project_delete_error()),
      AsyncResult.match(h.queries.projects, {
        onInitial: () => loading(h),
        onFailure: () => failed(h, m.project_fetch_error()),
        onSuccess: ({ value }) => {
          const selected = value.find((p) => p.id === model.confirm);
          return [
            selected &&
              confirmDelete(
                h,
                m.project_delete_description({ name: selected.name }),
                Message.Delete(),
                Message.Confirm({ id: "" }),
              ),
            table(
              h,
              "projects",
              m.projects_title(),
              {
                name: m.project(),
                id: "ID",
                methods: m.oauth_client_auth_options(),
                branding: m.oauth_client_branding(),
              },
              value.map(({ id, name, data, logo }) => ({
                id,
                label: name,
                cells: {
                  name,
                  id,
                  methods: [
                    data.authOptions?.emailPassword !== false &&
                      m.oauth_client_auth_email_password(),
                    data.authOptions?.emailOtp !== false && m.oauth_client_auth_email_otp(),
                    data.authOptions?.google !== false && m.oauth_client_auth_google(),
                  ]
                    .filter(Boolean)
                    .join(", "),
                  branding:
                    [
                      logo && m.oauth_client_logo_configured(),
                      data.branding?.themeCss && m.oauth_client_theme_configured(),
                    ]
                      .filter(Boolean)
                      .join(", ") || m.admin_none(),
                },
                actions: [{ id: "preview", name: m.admin_action_preview() }, ...editActions()],
              })),
              (id, action) =>
                action === "delete" ? Message.Confirm({ id }) : Message.Open({ id, action }),
            ),
          ];
        },
      }),
    ),
});
