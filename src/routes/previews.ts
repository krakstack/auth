import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Html } from "effect/ui/html";
import { AuthProviderState } from "@krak-stack/auth/auth-provider/html";
import { Preferences } from "@/components/preferences";
import { m } from "@/paraglide/messages";
import { UserButtonLive } from "@krak-stack/auth/user-button/html";
import { OrganizationSwitcher } from "@krak-stack/auth/organization-switcher/html";
export const permissions = {
  projects: ["read", "create", "update", "delete"],
  users: ["read", "invite", "update"],
  billing: ["read", "manage"],
};
export const Previews = Html.component({
  name: "Previews",
  model: Schema.Null,
  message: Schema.Never,
  reads: { auth: AuthProviderState },
}).make({
  init: () => null,
  update: () => null,
  view: (h) =>
    h.main.class("mx-auto max-w-xl grid gap-6 py-10").children(
      Preferences(h, {}),
      h.h2.children(m.organization_switcher_preview_title()),
      h.p.children(m.organization_switcher_preview_description()),
      OrganizationSwitcher(h, { props: { apiKeyPermissions: permissions } }),
      UserButtonLive(h, { props: { apiKeyPermissions: permissions } }),
      h.h2.children(m.organization_switcher_five_preview_title()),
      h.p.children(m.organization_switcher_five_preview_description()),
      OrganizationSwitcher(h, {
        key: "limited",
        props: {
          allowedOrganizationIds: AsyncResult.getOrElse(h.reads.auth.organizations, () => [])
            .slice(0, 6)
            .map((o) => o.id),
          apiKeyPermissions: permissions,
        },
      }),
    ),
});
