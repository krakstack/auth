import {
  table,
  editActions,
  confirmDelete,
  TableSearch,
  text,
  reference,
  badges,
} from "@/components/registry-table";
import { replaceSearch } from "@/components/table-search";
import { Eye, Plus } from "@krak-stack/registry/lucide-effect";
import { formDialog } from "@/components/form-dialog";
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
  Search: TableSearch,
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
    Search: ($, { search }) => $.run(replaceSearch(search)),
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
    h.section.class("grid gap-6").children(
      SidebarPageHeader(h, {
        props: {
          title: m.projects_title(),
          description: m.projects_description(),
          badge: { label: m.admin_badge_admin() },
        },
        slots: {
          actions: Button(h, { onPress: Message.Toggle() }).children(
            Plus(h, { size: 16 }),
            m.project_create(),
          ),
        },
      }),
      model.creating &&
        formDialog(
          h,
          m.project_create_title(),
          m.project_form_description(),
          Message.Toggle(),
          ProjectForm(h, { props: h.props, onEmit: { Submit: () => Message.Toggle() } }),
        ),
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
                m.project_delete_title(),
              ),
            table(
              h,
              "projects",
              m.projects_title(),
              [
                {
                  id: "name",
                  headerName: m.project(),
                  type: "reference",
                  typeOptions: { imageVariant: "square" },
                },
                text("authOptions", m.oauth_client_auth_options(), badges("secondary")),
                text("branding", m.oauth_client_branding(), badges("outline", m.admin_none())),
              ],
              value.map(({ id, name, data, logo }) => ({
                id,
                label: name,
                cells: {
                  name: reference(name, id, logo),
                  authOptions: [
                    data.authOptions?.emailPassword !== false &&
                      m.oauth_client_auth_email_password(),
                    data.authOptions?.emailOtp !== false && m.oauth_client_auth_email_otp(),
                    data.authOptions?.google !== false && m.oauth_client_auth_google(),
                  ]
                    .filter(Boolean)
                    .join("\n"),
                  branding: [
                    logo && m.oauth_client_logo_configured(),
                    data.branding?.themeCss && m.oauth_client_theme_configured(),
                  ]
                    .filter(Boolean)
                    .join("\n"),
                },
                actions: [
                  { id: "preview", name: m.admin_action_preview(), icon: Eye },
                  ...editActions(),
                ],
              })),
              (id, action) =>
                action === "delete" ? Message.Confirm({ id }) : Message.Open({ id, action }),
              Message.Search,
            ),
          ];
        },
      }),
    ),
});
