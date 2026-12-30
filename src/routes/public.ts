import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";
import { KrakstackProvider } from "@krak-stack/registry/krakstack-provider/html";
import { DocsDocument } from "@krak-stack/registry/docs/client";
import { Loading } from "@krak-stack/registry/loading/html";
import { localizeHref } from "@/paraglide/runtime";
import { follow, Redirect } from "@/navigation";
import { m } from "@/paraglide/messages";
import { SiteRoute, docsRequest } from "@/router";
import { Home } from "./home";
import { DocsPage } from "./docs";

const Message = UiSchema.TaggedEnum({
  Navigate: { href: Schema.String },
  PlatformSelected: { platform: Schema.String },
});
export const PublicSite = Html.component({
  name: "PublicSite",
  props: Schema.Struct({ route: SiteRoute }),
  model: Schema.String,
  message: Message,
  queries: {
    document: {
      query: DocsDocument,
      args: ({ props }) => docsRequest(props.route),
      dropPrevious: true,
    },
  },
}).make({
  init: () => "react",
  update: {
    Navigate: ($, { href }) => $.run(follow(href)),
    PlatformSelected: (_, { platform }) => platform,
  },
  head: ({ props, queries }) => {
    const locale = props.route.params.locale;
    const page = AsyncResult.getOrElse(queries.document, () => undefined)?.page;
    const title = page
      ? `${page.title} | ${m.app_name()}`
      : `${m.home_heading()} | ${m.app_name()}`;
    const description = page?.description ?? m.home_description();
    const href = (language: string) => `https://auth.krakstack.net/${language}${page?.path ?? "/"}`;
    return [
      HtmlHead.lang(locale),
      Head.title(title),
      HtmlHead.meta({ name: "description", content: description }),
      HtmlHead.meta({ property: "og:title", content: title }),
      HtmlHead.meta({ property: "og:description", content: description }),
      HtmlHead.meta({ property: "og:url", content: href(locale) }),
      HtmlHead.meta({ name: "twitter:card", content: "summary" }),
      HtmlHead.link({ rel: "canonical", href: href(locale) }),
      ...["en", "fr", "x-default"].map((hreflang) =>
        HtmlHead.link({
          rel: "alternate",
          hreflang,
          href: href(hreflang === "x-default" ? "en" : hreflang),
        }),
      ),
      HtmlHead.jsonLd({
        "@context": "https://schema.org",
        "@type": page ? "Article" : "WebSite",
        name: title,
        url: href(locale),
      }),
    ];
  },
  view: (h, platform) => {
    const { route } = h.props;
    const request = docsRequest(route);
    const result = h.queries.document;
    if (request && AsyncResult.isSuccess(result) && result.value.redirectTo) {
      const href = localizeHref(result.value.redirectTo, { locale: route.params.locale });
      return h.a.attr("href", href).onMount(Redirect({ href })).children(m.home_view_docs());
    }
    return KrakstackProvider(h, {
      props: { locale: route.params.locale, locales: ["en", "fr"] },
      view: () => {
        if (!request) return Home(h, {});
        if (AsyncResult.isFailure(result))
          return h.p.attr("role", "alert").children(m.docs_page_load_failed());
        if (AsyncResult.isInitial(result)) return Loading(h, { props: { variant: "centered" } });
        return DocsPage(h, request, result.value, platform, Message);
      },
    });
  },
});
