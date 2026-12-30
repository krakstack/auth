import { DataTable } from "@krak-stack/registry/data-table/html";
import { krakstackLocaleRead } from "@krak-stack/registry/krakstack-provider/html";
import { Schema } from "effect";
import { Html } from "effect/ui/html";
import { memberActions, membersTableCopy } from "./index.js";
import { MembersTableEvent, MembersTablePropsSchema } from "./schema.js";

export { MembersTableEvent, MembersTablePropsSchema };
export type { MembersTableMessages, MembersTableProps, MembersTableRow } from "./schema.js";


export const MembersTable = Html.component({
  name: "MembersTable",
  props: MembersTablePropsSchema,
  model: Schema.Null,
  message: MembersTableEvent,
  events: MembersTableEvent,
  reads: { locale: krakstackLocaleRead },
  restore: false,
}).make({
  init: () => null,
  update: ($, event) => $.emit(event),
  view: (h) => {
    const props = h.props;
    const { language, messages: m } = membersTableCopy(
      props.locale ?? h.reads.locale?.locale,
      props.messages,
    );
    return DataTable(h, {
      props: {
        label: m.caption,
        locale: language,
        columnDefs: [
          { id: "user", type: "reference", headerName: m.user },
          {
            id: "roles",
            type: "list",
            display: "list",
            emptyLabel: m.noRoles,
            headerName: m.roles,
          },
          { id: "joined", type: "date", headerName: m.joined },
        ],
        rowData: props.members.map((member) => ({
          id: member.id,
          label: member.user.label,
          cells: {
            user: member.user,
            roles: member.roles,
            joined: member.joinedAt.toISOString(),
          },
          actions: memberActions(props, member).map((action) => ({
            ...action,
            disabled: props.pending,
          })),
        })),
        features: props.exportName ? { export: { baseName: props.exportName } } : undefined,
        status: { empty: m.empty, loading: props.loading, error: props.error },
      },
      onEmit: (event) => {
        if (props.pending || event._tag !== "RowActionRequested") return;
        const member = props.members.find(({ id }) => id === event.rowId);
        if (!member || !memberActions(props, member).some(({ id }) => id === event.actionId))
          return;
        return MembersTableEvent.ActionRequested({
          memberId: member.id,
          actionId: event.actionId,
        });
      },
    });
  },
});
