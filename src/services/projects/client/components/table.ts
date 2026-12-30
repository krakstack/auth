import { editActions, reference } from "@/components/table-columns";
import { DataTable } from "@krak-stack/registry/data-table/html";
import { replaceSearch, tableDefaults, TableSearch } from "@/components/table-search";
import { Eye, Plus } from "@krak-stack/registry/lucide-effect";
import { confirmDelete, formDialog } from "@/components/form-dialog";
import { Effect, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope } from "@/services/admin/client/schema";
import { Button } from "@/components/effectcn/button";
import { failed } from "@/components/fields";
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
  StateChanged: TableSearch,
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
    StateChanged: ($, { state }) => $.run(replaceSearch(state)),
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
  view: (h, model) => {
    const result = h.queries.projects;
    const projects = AsyncResult.getOrElse(result, () => []);
    const selected = projects.find((p) => p.id === model.confirm);
    return h.section.class("flex min-h-0 flex-1 flex-col gap-6").children(
      SidebarPageHeader(h, {
        props: {
          title: m.projects_title(),
          description: m.projects_description(),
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
      selected &&
        confirmDelete(
          h,
          m.project_delete_description({ name: selected.name }),
          Message.Delete(),
          Message.Confirm({ id: "" }),
          m.project_delete_title(),
        ),
      AsyncResult.isFailure(result)
        ? failed(h, m.project_fetch_error())
        : DataTable(h, {
            props: {
              ...tableDefaults(result, "projects"),
              label: m.projects_title(),
              columnDefs: [
                {
                  id: "name",
                  headerName: m.project(),
                  type: "reference",
                  typeOptions: { imageVariant: "square" },
                },
                {
                  id: "authOptions",
                  type: "list",
                  display: "badge",
                  headerName: m.oauth_client_auth_options(),
                  emptyLabel: m.admin_none(),
                },
                {
                  id: "branding",
                  type: "list",
                  display: "badge",
                  headerName: m.oauth_client_branding(),
                  emptyLabel: m.admin_none(),
                },
              ],
              rowData: projects.map(({ id, name, data, logo }) => ({
                id,
                label: name,
                cells: {
                  name: reference(name, id, logo),
                  authOptions: [
                    ...(data.authOptions?.emailPassword !== false
                      ? [{ value: "emailPassword", label: m.oauth_client_auth_email_password() }]
                      : []),
                    ...(data.authOptions?.emailOtp !== false
                      ? [{ value: "emailOtp", label: m.oauth_client_auth_email_otp() }]
                      : []),
                    ...(data.authOptions?.google !== false
                      ? [{ value: "google", label: m.oauth_client_auth_google() }]
                      : []),
                  ],
                  branding: [
                    ...(logo ? [{ value: "logo", label: m.oauth_client_logo_configured() }] : []),
                    ...(data.branding?.themeCss
                      ? [{ value: "theme", label: m.oauth_client_theme_configured() }]
                      : []),
                  ],
                },
                actions: [
                  { id: "preview", name: m.admin_action_preview(), icon: Eye },
                  ...editActions(),
                ],
              })),
            },
            onEmit: (event) => {
              if (event._tag === "StateChanged") return event;
              if (event._tag === "RowActivated")
                return Message.Open({ id: event.rowId, action: "open" });
              if (event._tag !== "RowActionRequested") return;
              const { rowId: id, actionId: action } = event;
              return action === "delete" ? Message.Confirm({ id }) : Message.Open({ id, action });
            },
          }),
    );
  },
});
