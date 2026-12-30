import { Effect, Schema } from "effect";
import { Command, Component, Head, Mount, Router, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";
import { Loading } from "@krak-stack/registry/loading/html";
import { SiteRoute, publicRoute } from "./router";
import { DocsPlatform, PublicSite } from "./routes/public";
import { m } from "./paraglide/messages";
import { SyncLocale } from "./components/preferences";

const PrivateSite = Component.lazy("PrivateSite", async () => {
  const [{ PrivateSite }, { adminBrowserLayer }] = await Promise.all([
    import("./routes/private"),
    import("./browser-layer"),
  ]);
  return PrivateSite.pipe(Component.provide(adminBrowserLayer(location.origin)));
});

// The server renders the loading state. Start session queries only after
// the browser adopts it, so no account data enters the hydration payload.
const Ready = Mount.make("Site/Ready", { args: {} }, () => Effect.succeed(true));
const PrivatePage = Html.component({
  name: "PrivatePage",
  props: Schema.Struct({ route: SiteRoute, adminOrganizationId: Schema.optional(Schema.String) }),
  model: Schema.Boolean,
  message: Schema.Boolean,
  restore: false,
}).make({
  init: () => false,
  update: (_, ready) => ready,
  head: ({ props }) => [
    HtmlHead.lang(props.route.params.locale),
    Head.title(m.app_name()),
    HtmlHead.meta({ name: "robots", content: "noindex,nofollow" }),
  ],
  view: (h, ready) => {
    const loading = () =>
      Loading(h, { props: { className: "min-h-svh", locale: h.props.route.params.locale } });
    if (!ready) return h.main.onMount(Ready({})).children(loading());
    return PrivateSite(h, {
      props: h.props,
      fallback: (result) =>
        result._tag === "Failure" ? h.p.attr("role", "alert").children(m.site_error()) : loading(),
    });
  },
});

const Message = UiSchema.TaggedEnum({ Routed: { route: SiteRoute } });
export const SiteApp = Html.component({
  name: "SiteApp",
  props: Schema.Struct({ route: SiteRoute, initialPlatform: Schema.optional(DocsPlatform), adminOrganizationId: Schema.optional(Schema.String) }),
  model: SiteRoute,
  message: Message,
  restore: false,
}).make({
  init: ({ props }) => props.route,
  update: ($, { route }) =>
    $.model.params.locale === route.params.locale
      ? route
      : $.set(route).run(SyncLocale.make({ locale: route.params.locale }).pipe(Command.asNoop)),
  subscriptions: ({ model }) => [
    Router.subscription(SiteRoute, model, (route) => Message.Routed({ route })),
  ],
  view: (h, route) => {
    const locale = route.params.locale;
    if (publicRoute(route))
      return PublicSite(h, {
        key: locale,
        props: { route, initialPlatform: h.props.initialPlatform },
      });
    return PrivatePage(h, { key: locale, props: { route, adminOrganizationId: h.props.adminOrganizationId } });
  },
});
