import { editActions, reference, codeCell, statusColumn } from "@/components/table-columns";
import { DataTable } from "@krak-stack/registry/data-table/html";
import { replaceSearch, tableDefaults, TableSearch } from "@/components/table-search";
import { confirmDelete, formDialog } from "@/components/form-dialog";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ServerCreateDomainPayload } from "@krak-stack/auth/admin";
import { Scope } from "@/services/admin/client/schema";
import { Button } from "@/components/effectcn/button";
import { Status, failed, field, loading, submit, toggle } from "@/components/fields";
import { m } from "@/paraglide/messages";
import { CreateDomain, UpdateDomain, DeleteDomain, GetDomainRecords, ListDomains } from "..";

const Draft = Schema.Struct({
  id: Schema.String,
  hostname: Schema.String,
  rootHostname: Schema.String,
  projectId: Schema.String,
  organizationId: Schema.String,
  managed: Schema.Boolean,
});
const Message = UiSchema.TaggedEnum({
  StateChanged: TableSearch,
  Edit: { id: Schema.String },
  Change: { draft: Draft },
  Cancel: {},
  Save: {},
  Delete: { id: Schema.String },
  Confirm: { id: Schema.String },
  Records: { id: Schema.String },
  Done: {},
  Failed: {},
});
const finish = {
  onSuccess: () => Message.Done(),
  onFailure: () => Message.Failed(),
};
export const Domains = Html.component({
  name: "Domains",
  props: Schema.Struct({
    ...Scope.fields,
    projectId: Schema.optional(Schema.String),
  }),
  message: Message,
  model: Schema.Struct({
    draft: Schema.optional(Draft),
    records: Schema.String,
    confirm: Schema.String,
    status: Status,
  }),
  restore: false,
  queries: {
    rows: {
      query: ListDomains,
      args: ({ props }) => ({ scopeKey: props.scopeKey }),
      restore: false,
      dropPrevious: true,
    },
    records: {
      query: GetDomainRecords,
      args: ({ props, model }) =>
        model.records ? { scopeKey: props.scopeKey, id: model.records } : undefined,
      restore: false,
      dropPrevious: true,
    },
  },
}).make({
  init: () => ({ records: "", confirm: "", status: "idle" }),
  update: {
    StateChanged: ($, { state }) => $.run(replaceSearch(state)),
    Edit: ($, { id }) => {
      const row = AsyncResult.getOrElse($.queries.rows, () => []).find((r) => r.id === id);
      return $.evolve({
        draft: {
          id,
          hostname: row?.hostname ?? "",
          rootHostname: row?.rootHostname ?? "",
          projectId: $.props.projectId ?? row?.projectId ?? "",
          organizationId: row?.organizationId ?? "",
          managed: row?.managed ?? true,
        },
        status: "idle",
      });
    },
    Change: ($, { draft }) => $.evolve({ draft, status: "idle" }),
    Cancel: ($) => $.evolve({ draft: undefined, status: "idle" }),
    Save: ($) => {
      const d = $.model.draft;
      if (!d) return $.model;
      const payload = {
        hostname: d.hostname.trim(),
        rootHostname: d.rootHostname.trim(),
        projectId: $.props.projectId ?? (d.projectId.trim() || null),
        organizationId: d.organizationId.trim() || null,
        managed: d.managed,
      };
      if (!Schema.is(ServerCreateDomainPayload)(payload)) return $.evolve({ status: "failed" });
      const args = { scopeKey: $.props.scopeKey, payload };
      return $.evolve({ status: "saving" }).run(
        d.id
          ? UpdateDomain.make({ ...args, id: d.id }).pipe(Command.match(finish))
          : CreateDomain.make(args).pipe(Command.match(finish)),
      );
    },
    Confirm: ($, { id }) => $.evolve({ confirm: id }),
    Delete: ($, { id }) =>
      $.run(DeleteDomain.make({ id, scopeKey: $.props.scopeKey }).pipe(Command.match(finish))),
    Records: ($, { id }) => $.evolve({ records: $.model.records === id ? "" : id }),
    Done: ($) => $.evolve({ draft: undefined, status: "saved", confirm: "", records: "" }),
    Failed: ($) => $.evolve({ status: "failed" }),
  },
  view: (h, model) => {
    const d = model.draft;
    const result = h.queries.rows;
    if (AsyncResult.isFailure(result)) return failed(h, m.domain_fetch_error());
    const rows = AsyncResult.getOrElse(result, () => []).filter(
      (row) => !h.props.projectId || row.projectId === h.props.projectId,
    );
    const selected = rows.find((row) => row.id === model.confirm);
    return h.section.class("flex min-h-0 min-w-0 flex-1 flex-col gap-6").children(
      !h.props.projectId &&
        SidebarPageHeader(h, {
          props: {
            title: m.domains_title(),
            description: m.domains_description(),
          },
        }),
      d
        ? formDialog(
            h,
            d.id ? m.domain_edit_title() : m.domain_create_title(),
            d.id ? m.domain_edit_description() : m.domain_create_description(),
            Message.Cancel(),
            h.form.on("submit", Message.Save()).children(
              h.fieldset
                .class("grid gap-3 max-w-xl")
                .disabled(model.status === "saving")
                .children(
                  field(
                    h,
                    m.domain_hostname(),
                    d.hostname,
                    (hostname) => Message.Change({ draft: { ...d, hostname } }),
                    {
                      disabled: rows.some((row) => row.id === d.id && row.managed),
                    },
                  ),
                  field(h, m.domain_root_hostname(), d.rootHostname, (rootHostname) =>
                    Message.Change({ draft: { ...d, rootHostname } }),
                  ),
                  !h.props.projectId &&
                    field(h, m.project(), d.projectId, (projectId) =>
                      Message.Change({ draft: { ...d, projectId } }),
                    ),
                  field(h, m.admin_column_organization(), d.organizationId, (organizationId) =>
                    Message.Change({ draft: { ...d, organizationId } }),
                  ),
                  toggle(
                    h,
                    m.domain_managed(),
                    d.managed,
                    Message.Change({ draft: { ...d, managed: !d.managed } }),
                  ),
                  h.small.children(m.domain_managed_description()),
                  submit(h, m.project_email_save(), model.status),
                  Button(h, {
                    props: { type: "button" },
                    variant: "outline",
                    onPress: Message.Cancel(),
                  }).children(m.actions_cancel()),
                ),
            ),
            model.status === "saving",
          )
        : null,
      !d && model.status === "failed" && failed(h, m.domain_delete_error()),
      selected &&
        confirmDelete(
          h,
          m.domain_delete_description({ hostname: selected.hostname }),
          Message.Delete({ id: selected.id }),
          Message.Confirm({ id: "" }),
          m.domain_delete_title(),
        ),
      h.div.class("min-w-0 space-y-4").children(
        h.div
          .class("flex justify-end")
          .children(Button(h, { onPress: Message.Edit({ id: "" }) }).children(m.domain_create())),
        DataTable(h, {
          props: {
            ...tableDefaults(result, "domains"),
            label: m.domains_title(),
            columnDefs: [
              {
                id: "hostname",
                type: "text",
                headerName: m.domain_hostname(),
                cellRenderer: codeCell,
              },
              {
                id: "rootHostname",
                type: "text",
                headerName: m.domain_root_hostname(),
                cellRenderer: codeCell,
              },
              statusColumn(
                "active",
                m.admin_column_status(),
                m.admin_status_active(),
                m.domain_pending(),
              ),
              {
                id: "organizationId",
                type: "reference",
                headerName: m.admin_column_organization(),
              },
              { id: "createdAt", type: "text", headerName: m.admin_column_created() },
            ],
            rowData: rows.map((row) => ({
              id: row.id,
              label: row.hostname,
              cells: {
                hostname: row.hostname,
                rootHostname: row.rootHostname,
                organizationId: row.organizationId
                  ? reference(
                      row.organizationName ?? row.organizationId,
                      row.organizationId,
                      row.organizationLogo,
                    )
                  : null,
                active: String(row.active),
                createdAt: row.createdAt.toLocaleDateString(),
              },
              actions: [{ id: "records", name: "DNS" }, ...editActions()],
            })),
          },
          onEmit: (event) => {
            if (event._tag === "StateChanged") return event;
            if (event._tag === "RowActivated") return Message.Records({ id: event.rowId });
            if (event._tag !== "RowActionRequested") return;
            const { rowId: id, actionId: action } = event;
            if (action === "delete") return Message.Confirm({ id });
            if (action === "edit") return Message.Edit({ id });
            return Message.Records({ id });
          },
        }),
      ),
      model.records &&
        AsyncResult.match(h.queries.records, {
          onInitial: () => loading(h),
          onFailure: () => failed(h, m.domain_fetch_error()),
          onSuccess: ({ value }) =>
            h.div.class("grid gap-2 break-all").children(
              h.strong.children(rows.find((r) => r.id === model.records)?.hostname),
              value.map((record) =>
                h.code.children(
                  [record.type, record.name, record.value, record.status].join(" · "),
                ),
              ),
            ),
        }),
    );
  },
});
