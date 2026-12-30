import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command } from "effect/ui";
import { Html } from "effect/ui/html";
import { AuthProviderState } from "@krak-stack/auth/auth-provider/html";
import { updateStep, Message } from "./navigation";
import { Navigate } from "@/navigation";
import { SignIn } from "./sign-in";
import { Verify } from "./verify-email";
import { Reset } from "./reset-password";
import { TwoFactor } from "./2fa";
import { Consent } from "./consent";
import { AppBrand } from "@krak-stack/registry/app-brand/html";
import { Users } from "@krak-stack/registry/lucide-effect";
import { Loading } from "@krak-stack/registry/loading/html";
import { authContext, authBaseUrl } from "@/services/auth/client";
import { Preferences } from "@/components/preferences";
import { AuthRoutes } from "@/router";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";
export const AuthPage = Html.component({
  name: "AuthPage",
  props: Schema.Struct({ route: AuthRoutes }),
  model: Schema.Null,
  message: Message,
  reads: { auth: AuthProviderState },
  restore: false,
}).make({
  init: () => null,
  update: ($, event) =>
    event._tag === "Navigate"
      ? $.run(Navigate.make({ href: event.href }).pipe(Command.asNoop))
      : $.run(updateStep(event)),
  view: (h) => {
    const { route } = h.props;
    const locale = route.params.locale;
    const result = h.reads.auth.config;
    if (AsyncResult.isInitial(result)) return Loading(h, { props: { className: "min-h-svh" } });
    if (AsyncResult.isFailure(result))
      return h.p
        .attr("role", "alert")
        .children(
          m.site_error(),
          " ",
          h.a.attr("href", location.href).attr("rel", "external").children(m.site_retry()),
        );
    const config = result.value;

    const auth = authContext(new URL(location.href));
    const context = {
      ...auth,
      common: { locale, baseUrl: authBaseUrl, defaultRedirectTo: auth.defaultRedirectTo },
    };
    const brand = AppBrand(h, {
      props: {
        label: config?.name ?? m.sidebar_brand(),
        subtitle: m.sidebar_brand_subtitle(),
        imageSrc: config?.logoUrl ?? undefined,
      },
      slots: { icon: Users(h, { size: 18 }) },
    });
    return h.main
      .class("relative grid min-h-screen place-items-center px-6 py-10")
      .attr("data-project-theme", config?.projectKey)
      .children(
        config?.themeCss && h.el("style").children(config.themeCss),
        h.a
          .class("absolute top-6 left-6 md:top-10 md:left-10")
          .attr("href", config?.rootDomain ? `//${config.rootDomain}` : localizeHref("/", { locale }))
          .children(brand),
        h.div.class("absolute top-6 right-6 md:top-10 md:right-10").children(Preferences(h, {})),
        h.div.class("flex w-full flex-col items-center").children(
          AuthRoutes.match(route, {
            SignIn: () => SignIn(h, { ...context, methods: config?.authOptions }),
            Verify: () => Verify(h, context),
            Reset: () => Reset(h, context),
            TwoFactor: () => TwoFactor(h, context),
            Consent: () => Consent(h, context),
          }),
        ),
      );
  },
});
