import { Effect, Redacted, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Component, Mount, Router } from "effect/ui";
import { Html } from "effect/ui/html";
import { KrakstackProvider } from "@krak-stack/registry/krakstack-provider/html";
import {
  KrakstackAuthProvider,
  AuthProviderState,
  provideAuth,
} from "@krak-stack/auth/auth-provider/html";
import { globalAdminRoles, hasAnyRole } from "@krak-stack/auth/roles";
import { UserButtonLive } from "@krak-stack/auth/user-button/html";
import { ShieldAlert } from "@krak-stack/registry/lucide-effect";
import { Loading } from "@krak-stack/registry/loading/html";
import { AdminRoutes, AuthRoutes, SiteRoute } from "@/router";
import { m } from "@/paraglide/messages";
import { authContext } from "@/services/auth/client";
import { authAccessLabels } from "@/services/auth/access-labels";
import { AuthPage } from "./auth/layout";
import { Admin } from "./admin/layout";
import { Previews } from "./previews";
import { AccountLocale } from "@/services/auth/client/components/account-locale";
import { Redirect } from "@/navigation";

const Gate = Html.component({
  name: "AdminGate",
  props: Schema.Struct({ route: AdminRoutes }),
  model: Schema.Null,
  message: Schema.String,
  reads: { auth: AuthProviderState },
  restore: false,
}).make({
  init: () => null,
  update: ($, href) => $.run(Router.Load.make({ href }).pipe(Command.asNoop)),
  view: (h) => {
    const result = h.reads.auth.session;
    if (AsyncResult.isFailure(result))
      return h.main
        .class("flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center")
        .children(
          h.p.attr("role", "alert").children(m.site_error()),
          h.a.attr("href", location.href).attr("rel", "external").children(m.site_retry()),
        );
    if (AsyncResult.isInitial(result))
      return Loading(h, { props: { className: "min-h-svh", label: m.admin_checking_access() } });
    const session = Redacted.value(result.value);
    const signInHref = `/${h.props.route.params.locale}/sign-in?${new URLSearchParams({ redirect: location.pathname + location.search + location.hash })}`;
    if (session === null)
      return h.a
        .attr("href", signInHref)
        .onMount(Redirect({ href: signInHref }))
        .children(m.auth_sign_in());
    if (session.session.impersonatedByOrganizationId || !hasAnyRole(session.user.role, globalAdminRoles))
      return h.main.class("grid min-h-svh place-items-center p-6").children(
        h.section.class("bg-card grid w-full max-w-md gap-4 rounded-xl border p-6").children(
          ShieldAlert(h, { size: 20 }),
          h.h1.class("text-lg font-semibold").children(m.admin_access_required()),
          h.p.class("text-muted-foreground text-sm").children(m.admin_no_permission(), " ", m.admin_mistake()),
          h.div.class("flex items-center gap-3 text-sm").children(
            UserButtonLive(h, {
              props: { signOutRedirect: signInHref },
              onEmit: {
                DialogChanged: () => undefined,
                SignedOut: ({ href }) => href,
                ImpersonationStopped: () => location.href,
              },
            }),
            session.user.email,
          ),
        ),
      );
    const scopeKey = [session.user.id, session.session.id].join(":");
    return Admin(h, { key: scopeKey, props: { ...h.props, scopeKey } });
  },
});
const ContextCookie = Mount.make(
  "Auth/Context",
  { args: { projectId: Schema.NullOr(Schema.String) } },
  (_: HTMLElement, { projectId }) =>
    Effect.sync(() => {
      document.cookie = `krakstack-auth.project_context=${encodeURIComponent(projectId ?? "")}; Path=/; Max-Age=${projectId ? 600 : 0}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      return Component.noop;
    }),
);
export const PrivateSite = Html.component({
  name: "PrivateSite",
  props: Schema.Struct({ route: SiteRoute }),
  model: Schema.Null,
  message: Schema.Never,
  restore: false,
})
  .make({
    init: () => null,
    update: () => null,
    view: (h) => {
      const { route } = h.props;
      const locale = route.params.locale;
      const { provider } = authContext(new URL(location.href));
      const admin = Schema.is(AdminRoutes)(route);
      const preview = route._tag === "Previews" && import.meta.env.DEV;
      return h.div.onMount(ContextCookie({ projectId: provider.projectId })).children(
        KrakstackProvider(h, {
          props: { locale, locales: ["en", "fr"] },
          view: () =>
            KrakstackAuthProvider(h, {
              props: {
                ...provider,
                accessLabels: authAccessLabels(),
                locale,
                loadOrganizations: preview,
                loadActiveOrganization: preview,
                loadInvitations: preview,
              },
              view: () =>
                h.div.children(
                  AccountLocale(h, {}),
                  preview
                    ? Previews(h, {})
                    : admin
                      ? Gate(h, { props: { route } })
                      : Schema.is(AuthRoutes)(route) && AuthPage(h, { props: { route } }),
                ),
            }),
        }),
      );
    },
  })
  .pipe(provideAuth);
