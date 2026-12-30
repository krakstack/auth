import { Effect, Redacted, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Mount } from "effect/ui";
import { Html } from "effect/ui/html";
import { KrakstackProvider } from "@krak-stack/registry/krakstack-provider/html";
import {
  KrakstackAuthProvider,
  AuthProviderState,
  provideAuth,
} from "@krak-stack/auth/auth-provider/html";
import { MemberRequired } from "@krak-stack/auth/member-required/html";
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

const Props = Schema.Struct({ route: SiteRoute, adminOrganizationId: Schema.optional(Schema.String) });
const Gate = Html.component({
  name: "AdminGate",
  props: Schema.Struct({ route: AdminRoutes, adminOrganizationId: Schema.optional(Schema.String) }),
  model: Schema.Null,
  message: Schema.Never,
  reads: { auth: AuthProviderState },
  restore: false,
}).make({
  init: () => null,
  update: () => null,
  view: (h) => {
    const organizationId = h.props.adminOrganizationId;
    const result = h.reads.auth.session;
    if (!organizationId || AsyncResult.isFailure(result))
      return h.p
        .attr("role", "alert")
        .children(
          m.admin_error_access_required(),
          " ",
          h.a.attr("href", location.href).attr("rel", "external").children(m.site_retry()),
        );
    if (AsyncResult.isInitial(result))
      return Loading(h, { props: { className: "min-h-svh", label: m.admin_checking_access() } });
    const session = Redacted.value(result.value);
    const signInHref = `/${h.props.route.params.locale}/sign-in?${new URLSearchParams({ redirect: location.pathname + location.search + location.hash })}`;
    if (!session)
      return h.a
        .attr("href", signInHref)
        .onMount(Redirect({ href: signInHref }))
        .children(m.auth_sign_in());
    const scopeKey = [
      session.user.id,
      session.session.id,
      session.session.activeOrganizationId,
      organizationId,
    ].join(":");
    return MemberRequired(h, {
      key: scopeKey,
      props: { organizationId, signInHref },
      slots: { content: Admin(h, { key: scopeKey, props: { ...h.props, scopeKey } }) },
    });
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
  props: Props,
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
                loadOrganizations: admin || preview,
                loadActiveOrganization: admin || preview,
                loadInvitations: preview,
              },
              view: () =>
                h.div.children(
                  AccountLocale(h, {}),
                  preview
                    ? Previews(h, {})
                    : admin
                      ? Gate(h, { props: { route, adminOrganizationId: h.props.adminOrganizationId } })
                      : Schema.is(AuthRoutes)(route) && AuthPage(h, { props: { route } }),
                ),
            }),
        }),
      );
    },
  })
  .pipe(provideAuth);
