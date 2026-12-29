import type { Component } from "effect/ui";
import type { Html } from "effect/ui/html";
import {
  DataTable as RegistryTable,
  type DataTableProps,
} from "@krak-stack/registry/data-table/html";
import { getLocale } from "@/paraglide/runtime";
import { Button } from "./effectcn/button";
import { m } from "@/paraglide/messages";

// The registry declarations widen the tables' requirements to `any`.
// They receive data from the parent and provide their own UI commands.
export type SelfContainedTable<T> =
  T extends Component.Component<
    infer N,
    infer P,
    infer M,
    infer Msg,
    infer E,
    infer _R,
    infer H,
    infer Q,
    infer S
  >
    ? Component.Component<N, P, M, Msg, E, never, H, Q, S>
    : never;

const DataTable = RegistryTable as SelfContainedTable<typeof RegistryTable>;
export const table = <M>(
  h: Html.H<M>,
  baseName: string,
  label: string,
  columns: Record<string, string>,
  rowData: DataTableProps["rowData"],
  action: (id: string, action: string) => M | undefined,
) =>
  DataTable(h, {
    props: {
      locale: getLocale(),
      label,
      rowActivation: true,
      features: {
        pagination: { mode: "client" },
        columnVisibility: true,
        export: { baseName, scope: "filteredRows" },
      },
      columnDefs: Object.entries(columns).map(([id, headerName]) => ({
        id,
        headerName,
        type: "text" as const,
      })),
      rowData,
    },
    onEmit: (event) =>
      event._tag === "RowActivated"
        ? action(event.rowId, "open")
        : event._tag === "RowActionRequested"
          ? action(event.rowId, event.actionId)
          : undefined,
  });

export const editActions = () => [
  { id: "edit", name: m.admin_action_edit() },
  { id: "delete", name: m.actions_delete(), variant: "destructive" as const },
];
export const confirmDelete = <M>(h: Html.H<M>, description: string, confirm: M, cancel: M) =>
  h.div
    .class("flex flex-wrap gap-3 rounded border p-4 items-center")
    .attr("role", "alert")
    .children(
      h.p.class("mr-auto").children(description),
      Button(h, { variant: "destructive", onPress: confirm }).children(m.site_confirm()),
      Button(h, { variant: "outline", onPress: cancel }).children(m.actions_cancel()),
    );
