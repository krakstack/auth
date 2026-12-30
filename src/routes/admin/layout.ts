import { Schema } from "effect";
import { follow } from "@/navigation";

import { Command, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { SidebarLayout } from "@krak-stack/registry/sidebar-layout/html";
import { UserButtonLive } from "@krak-stack/auth/user-button/html";
import { OrganizationSwitcher } from "@krak-stack/auth/organization-switcher/html";
import { m } from "@/paraglide/messages";
import { Preferences } from "@/components/preferences";
import { Scope } from "@/api-client";
import { AdminRoutes, ProjectRoutes } from "@/router";
import { permissions } from "../previews";
import * as Dashboard from "./index";
import * as Projects from "./projects/index";
import * as Keys from "./api-keys";
import * as Audit from "./audit";
import * as Users from "./users";
import * as Organizations from "./organizations";
import * as Domains from "./domains";
import * as Webhooks from "./webhooks";
import { ProjectPage } from "./projects/$projectId/layout";

const pages = { Dashboard, Projects, Keys, Users, Organizations, Audit, Domains, Webhooks };

const Message = UiSchema.TaggedEnum({ Navigate: { href: Schema.String }, Reload: {} });

export const Admin = Html.component({
  name: "Admin",
  props: Schema.Struct({ ...Scope.fields, route: AdminRoutes }),
  model: Schema.Null,
  message: Message,
  restore: false,
}).make({
  init: () => null,
  update: {
    Navigate: ($, { href }) => $.run(follow(href)),
    Reload: ($) => $.run(Router.Load.make({ href: location.href }).pipe(Command.asNoop)),
  },
  view: (h) => {
    const { route, scopeKey } = h.props;

    const item = (key: "Dashboard" | "Projects" | "Keys" | "Audit" | "Users" | "Organizations") => {
      const { label, ...options } = pages[key].navigation;
      return {
        ...options,
        label: label(),
        href: AdminRoutes[key].href({ params: { locale: route.params.locale } }),
      };
    };
    const groups = [
      {
        label: m.sidebar_group_manage(),
        items: [item("Dashboard"), item("Projects"), item("Keys"), item("Audit")],
      },
      { label: m.sidebar_group_admin(), items: [item("Users"), item("Organizations")] },
    ];
    const content = Schema.is(ProjectRoutes)(route)
      ? ProjectPage(h, { key: route.params.projectId, props: { scopeKey, route } })
      : pages[route._tag].page(h, { scopeKey });
    const tablePage =
      route._tag !== "Dashboard" && route._tag !== "Project" && route._tag !== "Settings";
    return SidebarLayout(h, {
      props: {
        groups,
        currentPath: location.pathname,
        // SidebarLayout reserves h-14 for its toolbar.
        contentClassName: `admin-content flex min-w-0 flex-col px-5 py-6 md:px-8 ${
          tablePage ? "min-h-[calc(100dvh-3.5rem)]" : ""
        }`,
      },
      slots: {
        sidebarHeader: OrganizationSwitcher(h, {
          props: {
            features: {
              organizationCreation: false,
              organizationSwitching: false,
              userInvitations: false,
            },
            side: "right",
            apiKeyPermissions: import.meta.env.DEV ? permissions : undefined,
          },
        }),
        headerActions: [
          Preferences(h, {}),
          UserButtonLive(h, {
            props: {
              className: "size-9 shadow-xs",
              signOutRedirect: "/",
              apiKeyPermissions: import.meta.env.DEV ? permissions : undefined,
            },
            onEmit: {
              DialogChanged: () => undefined,
              SignedOut: ({ href }) => Message.Navigate({ href }),
              ImpersonationStopped: () => Message.Reload(),
            },
          }),
        ],
        content,
      },
    });
  },
});
