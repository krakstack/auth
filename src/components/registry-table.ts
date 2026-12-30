import { UiSchema } from "effect/ui";
import { AsyncResult } from "effect/reactivity";
import { DataTable, tableMessages } from "./data-table";
import { Menu } from "effect/ui/kit";
import { MenuTrigger, MenuPositioner, MenuPopup, MenuItem } from "./effectcn/menu";
import { Schema } from "effect";
import { Query } from "@krak-stack/registry/query";
import { Pencil, Trash2 } from "@krak-stack/registry/lucide-effect";
import { readSearch } from "./table-search";
import { Badge, type BadgeVariant } from "./effectcn/badge";
import { assetUrl } from "@/lib/assets";
import { authBaseUrl } from "@/services/auth/client";
import { Html } from "effect/ui/html";
import {
  type DataTableProps,
  type DataTableCellRenderer,
} from "@krak-stack/registry/data-table/html";
import { getLocale } from "@/paraglide/runtime";
import { Button } from "./effectcn/button";
import { formDialog } from "./form-dialog";
import { m } from "@/paraglide/messages";

const Pick = UiSchema.TaggedEnum({ Picked: { value: Schema.String } });
const MenuMessage = UiSchema.TaggedEnum({
  Open: { open: Schema.Boolean },
  Picked: { value: Schema.String },
});
export const tableWithActions = "table-with-actions";

export const TableActions = Html.component({
  name: "TableActions",
  props: Schema.Struct({
    items: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
  }),
  model: Schema.Boolean,
  message: MenuMessage,
  events: Pick,
  restore: false,
}).make({
  init: () => false,
  update: {
    Open: (_, { open }) => open,
    Picked: ($, { value }) => $.set(false).emit(Pick.Picked({ value })),
  },
  view: (h, open) =>
    Menu(h, {
      props: { open, items: h.props.items, align: "end", sideOffset: 4 },
      onEmit: (event) =>
        event._tag === "Picked"
          ? MenuMessage.Picked({ value: event.value })
          : event._tag === "RequestedOpen" || event._tag === "RequestedClose"
            ? MenuMessage.Open({ open: event._tag === "RequestedOpen" })
            : undefined,
      view: (menu) =>
        h.div
          .class("table-actions")
          .children(
            MenuTrigger(h, menu).children(m.actions_title()),
            MenuPositioner(h, menu).children(
              MenuPopup(h, menu).children(
                h.props.items.map(({ value, label }) =>
                  MenuItem(h, menu, { value }).children(label),
                ),
              ),
            ),
          ),
    }),
});
export const TableSearch = { search: Schema.toType(Query) };
export const reference = (label: string, description: string, logo?: string | null) => ({
  label,
  description,
  imageSrc: assetUrl(logo, authBaseUrl) || null,
});
export const text = (id: string, headerName: string, cellRenderer?: DataTableCellRenderer) => ({
  id,
  headerName,
  type: "text" as const,
  ...(cellRenderer && { cellRenderer }),
});
export const codeCell: DataTableCellRenderer = (h, { value }) =>
  h.code
    .class("text-muted-foreground text-xs whitespace-pre-line")
    .children(typeof value === "string" ? value : "");
export const badges =
  (variant: BadgeVariant, empty = ""): DataTableCellRenderer =>
  (h, { value }) =>
    typeof value === "string" && value
      ? h.div
          .class("flex flex-wrap gap-1.5")
          .children(value.split("\n").map((label) => Badge(h, { variant }).children(label)))
      : h.span.class("text-muted-foreground text-sm").children(empty);
export const statusColumn = (id: string, headerName: string, yes: string, no: string) => ({
  id,
  headerName,
  type: "text" as const,
  display: "badge" as const,
  typeOptions: {
    options: [
      { value: "true", label: yes, variant: "default" as const },
      { value: "false", label: no, variant: "secondary" as const },
    ],
  },
});
export const table = <M>(
  h: Html.H<M>,
  baseName: string,
  label: string,
  columnDefs: DataTableProps["columnDefs"],
  result: AsyncResult.AsyncResult<unknown, unknown>,
  rowData: DataTableProps["rowData"],
  action: (id: string, action: string) => M | undefined,
  search: (change: { search: typeof Query.Type }) => M,
) =>
  DataTable(h, {
    key: baseName,
    props: {
      locale: getLocale(),
      messages: tableMessages,
      label,
      status: { loading: AsyncResult.isInitial(result) || result.waiting },
      rowActivation: true,
      initialState: readSearch(Query, Schema.decodeSync(Query)({})),
      features: {
        search: true,
        pagination: false,
        columnVisibility: true,
        ...(baseName !== "webhooks" && { export: { baseName, scope: "filteredRows" as const } }),
      },
      columnDefs,
      rowData,
    },
    onEmit: (event) =>
      event._tag === "RowActivated"
        ? action(event.rowId, "open")
        : event._tag === "RowActionRequested"
          ? action(event.rowId, event.actionId)
          : event._tag === "StateChanged"
            ? search({ search: event.state })
            : undefined,
  });

export const editActions = () => [
  { id: "edit", name: m.admin_action_edit(), icon: Pencil },
  { id: "delete", name: m.actions_delete(), icon: Trash2, variant: "destructive" as const },
];
export const confirmDelete = <M>(
  h: Html.H<M>,
  description: string,
  confirm: M,
  cancel: M,
  title = m.actions_delete(),
) =>
  formDialog(
    h,
    title,
    description,
    cancel,
    h.div
      .class("flex justify-end gap-2")
      .children(
        Button(h, { variant: "outline", onPress: cancel }).children(m.actions_cancel()),
        Button(h, { variant: "destructive", onPress: confirm }).children(m.actions_delete()),
      ),
  );
