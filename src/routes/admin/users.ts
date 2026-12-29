import { Users as Icon } from "@krak-stack/registry/lucide-effect";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Query } from "@krak-stack/registry/query";
import { readSearch, replaceSearch } from "@/components/table-search";
import { m } from "@/paraglide/messages";
import { AdminUsersTable } from "@krak-stack/auth/admin-users/html";

const Message = UiSchema.TaggedEnum({
  Search: { search: Schema.toType(Query) },
});
const Users = Html.component({
  name: "AdminUsersPage",
  model: Schema.Struct({ search: Schema.toType(Query) }),
  message: Message,
  restore: false,
}).make({
  init: () => ({ search: readSearch(Query, Schema.decodeSync(Query)({})) }),
  update: {
    Search: ($, { search }) => $.evolve({ search }).run(replaceSearch(search)),
  },
  view: (h, model) =>
    h.div.class("grid gap-6").children(
      SidebarPageHeader(h, {
        props: { title: m.admin_users_title(), description: m.admin_users_description() },
      }),
      AdminUsersTable(h, {
        props: { search: model.search },
        onEmit: { SearchChanged: Message.Search },
      }),
    ),
});

export const page = <M>(h: Html.H<M>) => Users(h, {});

export const navigation = { label: m.sidebar_nav_users, icon: Icon };
