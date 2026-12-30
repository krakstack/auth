import { Effect, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Head, UiSchema } from "effect/ui";
import { Cookies } from "effect/http";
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

const platformCookie = "krakstack_docs_platform";
export const DocsPlatform = Schema.Literals(["react", "html"]);
export const readDocsPlatform = (cookies: string) =>
  Cookies.parseHeader(cookies)[platformCookie] === "html" ? "html" : "react";
const SavePlatform = Command.make(
  "Docs/SavePlatform",
  { args: { platform: DocsPlatform } },
  ({ platform }) =>
    Effect.sync(() => {
      const secure = location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${platformCookie}=${platform}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    }),
);

const Message = UiSchema.TaggedEnum({
  Navigate: { href: Schema.String },
  PlatformSelected: { platform: Schema.String },
});
export const PublicSite = Html.component({
  name: "PublicSite",
  props: Schema.Struct({ route: SiteRoute, initialPlatform: Schema.optional(DocsPlatform) }),
  model: DocsPlatform,
  message: Message,
  queries: {
    document: {
      query: DocsDocument,
      args: ({ props }) => docsRequest(props.route),
    },
  },
}).make({
  init: ({ props }) => props.initialPlatform ?? readDocsPlatform(globalThis.document?.cookie ?? ""),
  update: {
    Navigate: ($, { href }) => $.run(follow(href)),
    PlatformSelected: ($, { platform }) =>
      Schema.is(DocsPlatform)(platform)
        ? $.set(platform).run(SavePlatform.make({ platform }).pipe(Command.asNoop))
        : $.model,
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
    if (request && AsyncResult.isSuccess(result) && !result.waiting && result.value.redirectTo) {
      const href = localizeHref(result.value.redirectTo, { locale: route.params.locale });
      return h.a.attr("href", href).onMount(Redirect({ href })).children(m.home_view_docs());
    }
    return KrakstackProvider(h, {
      props: { locale: route.params.locale, locales: ["en", "fr"] },
      view: () => {
        if (!request) return Home(h, {});
        if (AsyncResult.isFailure(result))
          return h.p.attr("role", "alert").children(m.docs_page_load_failed());
        if (AsyncResult.isInitial(result)) return Loading(h, { props: { className: "min-h-svh" } });
        return DocsPage(h, request, result.value, platform, Message);
      },
    });
  },
});
