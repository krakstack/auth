import { expect, it } from "@effect/vitest";
import { Docs } from "@krak-stack/registry/docs";
import { DocsDocument } from "@krak-stack/registry/docs/client";
import { Effect, Layer, Option } from "effect";
import { Router } from "effect/ui";
import { HtmlServer } from "effect/ui/html";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { TestHost } from "effect/ui/testing";
import { TestClock } from "effect/testing";
import { docsLayer } from "@/lib/docs.server";
import { Navigate } from "@/navigation";
import { SiteRoute } from "@/router";
import { SiteApp } from "@/site-app";
import { PublicSite, readDocsPlatform } from "./public";

const renderArticle = Effect.fnUntraced(function* (locale: "en" | "fr", slug: string, cookie = "") {
  const url = `/${locale}/docs/${slug}`;
  const route = Option.getOrThrow(SiteRoute.parse(url));
  const data = yield* Docs.use((docs) => docs.document(locale, slug));
  const { html, failures } = yield* HtmlServer.renderToHtml(SiteApp, {
    route,
    initialPlatform: readDocsPlatform(cookie),
  }).pipe(
    Effect.provide([
      Navigate.layer.pipe(Layer.provideMerge(Router.static({ routes: SiteRoute, url }))),
      DocsDocument.toLayer(() => Effect.succeed(data)),
    ]),
  );
  expect(failures).toHaveLength(0);
  return { data, html };
}, Effect.provide(docsLayer));

it.effect.each(["en", "fr"] as const)(
  "renders %s article content and working section targets before hydration",
  (locale) =>
    Effect.gen(function* () {
      const { data, html } = yield* renderArticle(locale, "setup");
      expect(html).toContain("data-markdown-prose");
      expect(html).toContain("<pre");
      expect(html).toContain(`href="/${locale}/docs/proxy"`);
      for (const heading of data.page!.headings) expect(html).toContain(`id="${heading.id}"`);
    }),
);

it.effect("opens Signin with React usage and a mount point for the HTML demo", () =>
  Effect.gen(function* () {
    const { html } = yield* renderArticle("en", "signin");
    expect(html).toContain("data-live-preview");
    expect(html).toContain("@krak-stack/auth/signin/react");
    expect(html.indexOf(">React<")).toBeGreaterThan(0);
    expect(html.indexOf(">Effect UI HTML<")).toBeGreaterThan(html.indexOf(">React<"));
  }),
);

it.effect("honors the saved HTML platform before hydration and ignores unknown values", () =>
  Effect.gen(function* () {
    const { html } = yield* renderArticle(
      "en",
      "signin",
      "locale=en; krakstack_docs_platform=html",
    );
    expect(html).toContain("@krak-stack/auth/signin/html");
    expect(html).not.toContain("@krak-stack/auth/signin/react");
    expect(readDocsPlatform("krakstack_docs_platform=unknown")).toBe("react");
  }),
);

it.effect("keeps the previous article visible until the next docs page arrives", () => {
  const url = "/en/docs/setup";
  const route = (path: string) => Option.getOrThrow(SiteRoute.parse(path));
  const document = (slug: string) =>
    Docs.use((docs) => docs.document("en", slug)).pipe(Effect.provide(docsLayer));
  return Effect.gen(function* () {
    const setup = yield* document("setup");
    const signin = yield* document("signin");
    yield* Effect.gen(function* () {
      const play = yield* HtmlPlay.make(PublicSite, { route: route(url) });
      const title = (name: string) => HtmlLocator.role("heading", { name });
      yield* play.expect(title(setup.page!.title)).toExist();
      play.root.setProps({ route: route("/en/docs/signin") });
      yield* play.expect(title(setup.page!.title)).toExist();
      yield* TestClock.adjust("1 second");
      yield* play.expect(title(signin.page!.title)).toExist();
      yield* play.expect(title(setup.page!.title)).toBeAbsent();
    }).pipe(
      Effect.scoped,
      Effect.provide([
        DocsDocument.toLayer(({ slug }) =>
          slug === "setup" ? Effect.succeed(setup) : Effect.as(Effect.sleep("1 second"), signin),
        ),
        Navigate.layer.pipe(Layer.provideMerge(Router.static({ routes: SiteRoute, url }))),
      ]),
      Effect.provide(TestHost.layer()),
    );
  });
});
