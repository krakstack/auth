import { Building2 as Icon } from "@krak-stack/registry/lucide-effect";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Query } from "@krak-stack/registry/query";
import { readSearch, replaceSearch } from "@/components/table-search";
import { m } from "@/paraglide/messages";
import { AdminOrganizationsTable } from "@krak-stack/auth/admin-organizations/html";
import { AdminOrganizationFormLive } from "@krak-stack/auth/admin-organization-form/html";
import { Button } from "@/components/effectcn/button";
const Message = UiSchema.TaggedEnum({
  Search: { search: Schema.toType(Query) },
  Create: {},
  Saved: {},
});
const Organizations = Html.component({
  name: "AdminOrganizationsPage",
  model: Schema.Struct({
    search: Schema.toType(Query),
    creating: Schema.Boolean,
    reload: Schema.Int,
  }),
  message: Message,
  restore: false,
}).make({
  init: () => ({
    search: readSearch(Query, Schema.decodeSync(Query)({})),
    creating: false,
    reload: 0,
  }),
  update: {
    Search: ($, { search }) => $.evolve({ search }).run(replaceSearch(search)),
    Create: ($) => $.evolve({ creating: !$.model.creating }),
    Saved: ($) => $.evolve({ creating: false, reload: $.model.reload + 1 }),
  },
  view: (h, model) =>
    h.div.class("grid gap-6").children(
      SidebarPageHeader(h, {
        props: {
          title: m.admin_organizations_title(),
          description: m.admin_organizations_description(),
        },
        slots: {
          actions: Button(h, { onPress: Message.Create() }).children(
            model.creating ? m.actions_cancel() : m.admin_create_organization(),
          ),
        },
      }),
      model.creating &&
        AdminOrganizationFormLive(h, {
          props: {},
          onEmit: { Submit: () => Message.Saved() },
        }),
      AdminOrganizationsTable(h, {
        props: { search: model.search, reloadKey: model.reload },
        onEmit: { SearchChanged: Message.Search },
      }),
    ),
});

export const page = <M>(h: Html.H<M>) => Organizations(h, {});

export const navigation = { label: m.sidebar_nav_organizations, icon: Icon };
