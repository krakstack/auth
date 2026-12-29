import { table, editActions, confirmDelete } from "@/components/registry-table";
import { Redacted, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { CopyButton } from "@krak-stack/registry/copy-button/html";
import { ProjectScope } from "@/api-client";
import { Button } from "@/components/effectcn/button";
import { Status, field, failed, loading, submit, toggle } from "@/components/fields";
import { m } from "@/paraglide/messages";
import { CreateOAuthClient, DeleteOAuthClient, ListOAuthClients, UpdateOAuthClient } from "..";
import { valuesToCreatePayload, valuesToPayload } from "../form";

const Draft = Schema.Struct({
  name: Schema.String,
  clientId: Schema.String,
  redirectUris: Schema.String,
  scope: Schema.Array(Schema.String),
});
const Credentials = Schema.Struct({
  clientId: Schema.String,
  secret: Schema.Redacted(Schema.String, { disallowJsonEncode: true }),
});
const Message = UiSchema.TaggedEnum({
  Edit: { clientId: Schema.String },
  Change: { draft: Draft },
  Cancel: {},
  Assign: { clientId: Schema.String },
  Save: {},
  Created: Credentials.fields,
  Confirm: { id: Schema.String },
  Delete: {},
  Saved: {},
  Failed: {},
});
const finish = { onSuccess: () => Message.Saved(), onFailure: () => Message.Failed() };
export const Clients = Html.component({
  name: "Clients",
  props: ProjectScope,
  message: Message,
  restore: false,
  model: Schema.Struct({
    draft: Schema.optional(Draft),
    credentials: Schema.optional(Credentials),
    confirm: Schema.String,
    status: Status,
  }),
  queries: {
    clients: {
      query: ListOAuthClients,
      args: ({ props }) => ({ scopeKey: props.scopeKey }),
      restore: false,
      dropPrevious: true,
    },
  },
}).make({
  init: () => ({ confirm: "", status: "idle" }),
  update: {
    Edit: ($, { clientId }) => {
      const row = AsyncResult.getOrElse($.queries.clients, () => []).find(
        (row) => row.clientId === clientId,
      );
      return $.evolve({
        draft: {
          clientId,
          name: row?.name ?? "",
          redirectUris: row?.redirectUris.join("\n") ?? "",
          scope: (row?.scope ?? "openid profile email").split(" "),
        },
        status: "idle",
      });
    },
    Change: ($, { draft }) => $.evolve({ draft, status: "idle" }),
    Cancel: () => ({ status: "idle", confirm: "" }),
    Assign: ($, { clientId }) =>
      $.evolve({ status: "saving" }).run(
        UpdateOAuthClient.make({
          clientId,
          scopeKey: $.props.scopeKey,
          payload: { projectId: $.props.projectId },
        }).pipe(Command.match(finish)),
      ),
    Save: ($) => {
      const d = $.model.draft;
      if (!d || !d.redirectUris.split(/[,\n]/).some((uri) => uri.trim()))
        return $.evolve({ status: "failed" });
      const { projectId, scopeKey } = $.props;
      const values = { ...d, projectId };
      return $.evolve({ status: "saving" }).run(
        d.clientId
          ? UpdateOAuthClient.make({
              scopeKey,
              clientId: d.clientId,
              payload: valuesToPayload(values, projectId),
            }).pipe(Command.match(finish))
          : CreateOAuthClient.make({
              scopeKey,
              payload: valuesToCreatePayload(values, projectId),
            }).pipe(
              Command.match({
                ...finish,
                onSuccess: ({ clientId, clientSecret }) =>
                  Message.Created({ clientId, secret: Redacted.make(clientSecret) }),
              }),
            ),
      );
    },
    Confirm: ($, { id }) => $.evolve({ confirm: id }),
    Delete: ($) =>
      $.run(
        DeleteOAuthClient.make({ clientId: $.model.confirm, scopeKey: $.props.scopeKey }).pipe(
          Command.match(finish),
        ),
      ),
    Created: (_, { clientId, secret }) => ({
      status: "saved",
      credentials: { clientId, secret },
      confirm: "",
    }),
    Saved: () => ({ status: "saved", confirm: "" }),
    Failed: ($) => $.evolve({ status: "failed" }),
  },
  view: (h, model) => {
    const { draft: d, credentials } = model;
    const result = h.queries.clients;
    if (AsyncResult.isInitial(result)) return loading(h);
    if (AsyncResult.isFailure(result)) return failed(h, m.admin_error_fetch_clients());
    const unassigned = result.value.filter((row) => !row.projectId);
    const scopes = [
      ["openid", m.oauth_client_scope_openid()],
      ["profile", m.oauth_client_scope_profile()],
      ["email", m.oauth_client_scope_email()],
      ["offline_access", m.oauth_client_scope_offline_access()],
    ];
    return h.section.class("grid gap-4").children(
      h.h2.class("font-semibold").children(m.admin_clients_title()),
      h.p.children(m.admin_clients_description()),
      credentials &&
        h.section
          .class("grid gap-2 rounded border p-4")
          .children(
            h.h3.children(m.admin_client_credentials_title()),
            h.p.children(m.admin_client_secret_warning()),
            h.code.children(credentials.clientId),
            CopyButton(h, { key: "client", props: { value: Redacted.make(credentials.clientId) } }),
            h.code.class("break-all").children(Redacted.value(credentials.secret)),
            CopyButton(h, { key: "secret", props: { value: credentials.secret } }),
            Button(h, { onPress: Message.Cancel() }).children(m.actions_cancel()),
          ),
      d
        ? h.form.on("submit", Message.Save()).children(
            h.fieldset
              .disabled(model.status === "saving")
              .class("grid max-w-xl gap-3")
              .children(
                field(h, m.admin_field_display_name(), d.name, (name) =>
                  Message.Change({ draft: { ...d, name } }),
                ),
                field(
                  h,
                  m.admin_field_redirect_uris(),
                  d.redirectUris,
                  (redirectUris) => Message.Change({ draft: { ...d, redirectUris } }),
                  { multiline: true },
                ),
                h.small.children(m.admin_field_redirect_uris_description()),
                scopes.map(([key, label]) =>
                  toggle(
                    h,
                    label,
                    d.scope.includes(key),
                    Message.Change({
                      draft: {
                        ...d,
                        scope: d.scope.includes(key)
                          ? d.scope.filter((s) => s !== key)
                          : [...d.scope, key],
                      },
                    }),
                  ),
                ),
                submit(h, m.project_email_save(), model.status),
                Button(h, {
                  variant: "outline",
                  props: { type: "button" },
                  onPress: Message.Cancel(),
                }).children(m.actions_cancel()),
              ),
          )
        : Button(h, {
            class: "justify-self-start",
            onPress: Message.Edit({ clientId: "" }),
          }).children(m.admin_create_client()),
      !d && model.status === "failed" && failed(h, m.site_error()),
      model.confirm &&
        confirmDelete(h, model.confirm, Message.Delete(), Message.Confirm({ id: "" })),
      table(
        h,
        "oauth-clients",
        m.admin_clients_title(),
        {
          name: m.admin_column_client(),
          clientId: m.admin_client_id_label(),
          uris: m.admin_column_redirect_uris(),
          scopes: m.admin_column_scopes(),
        },
        result.value
          .filter((row) => row.projectId === h.props.projectId)
          .map((row) => ({
            id: row.clientId,
            label: row.name ?? row.clientId,
            cells: {
              name: row.name ?? "",
              clientId: row.clientId,
              uris: row.redirectUris.join(", "),
              scopes: row.scope ?? "",
            },
            actions: editActions(),
          })),
        (clientId, action) =>
          action === "delete" ? Message.Confirm({ id: clientId }) : Message.Edit({ clientId }),
      ),
      d?.clientId &&
        h.div
          .class("flex items-center gap-2")
          .children(
            h.code.children(d.clientId),
            CopyButton(h, { key: "editing", props: { value: Redacted.make(d.clientId) } }),
          ),
      h.details.children(
        h.summary.children(m.oauth_client_assign_existing()),
        !unassigned.length && m.oauth_client_no_unassigned(),
        unassigned.map((row) =>
          Button(h, {
            variant: "outline",
            onPress: Message.Assign({ clientId: row.clientId }),
          }).children(row.name ?? row.clientId),
        ),
      ),
    );
  },
});
