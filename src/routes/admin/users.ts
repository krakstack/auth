import { Users as Icon } from "@krak-stack/registry/lucide-effect";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Query } from "@krak-stack/registry/query";
import { readSearch, replaceSearch } from "@/components/table-search";
import { m } from "@/paraglide/messages";
import { AdminUsersTableWithTotal } from "@krak-stack/auth/admin-users/html";
import { Scope } from "@/api-client";

const Message = UiSchema.TaggedEnum({
  Search: { search: Schema.toType(Query) },
  TotalChanged: { total: Schema.Finite },
});
const Users = Html.component({
  name: "AdminUsersPage",
  props: Scope,
  model: Schema.Struct({ search: Schema.toType(Query), total: Schema.Finite }),
  message: Message,
  restore: false,
}).make({
  init: () => ({ search: readSearch(Query, Schema.decodeSync(Query)({})), total: 0 }),
  update: {
    Search: ($, { search }) => $.evolve({ search }).run(replaceSearch(search)),
    TotalChanged: ($, { total }) => $.evolve({ total }),
  },
  view: (h, model) =>
    h.div.class("flex min-h-0 flex-1 flex-col gap-6").children(
      SidebarPageHeader(h, {
        props: {
          title: m.admin_users_title(),
          description: `${m.admin_users_description()} ${model.total === 1 ? m.admin_users_count_single() : m.admin_users_count({ count: String(model.total) })}`,
        },
      }),
      AdminUsersTableWithTotal(h, {
        props: { ...h.props, search: model.search, className: "grow grid-rows-[auto_1fr_auto]" },
        onEmit: { SearchChanged: Message.Search, TotalChanged: Message.TotalChanged },
      }),
    ),
});

export const page = <M>(h: Html.H<M>, props: typeof Scope.Type) => Users(h, { props });

export const navigation = { label: m.sidebar_nav_users, icon: Icon };
