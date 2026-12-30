import { expect, it } from "@effect/vitest";
import { Docs } from "@krak-stack/registry/docs";
import { DocsDocument } from "@krak-stack/registry/docs/client";
import { Effect, Layer, Option } from "effect";
import { Router } from "effect/ui";
import { HtmlServer } from "effect/ui/html";
import { docsRuntime } from "@/lib/docs.server";
import { Navigate } from "@/navigation";
import { SiteRoute } from "@/router";
import { SiteApp } from "@/site-app";

const renderArticle = async (locale: "en" | "fr", slug: string) => {
  const url = `/${locale}/docs/${slug}`;
  const route = Option.getOrThrow(SiteRoute.parse(url));
  const data = await docsRuntime.runPromise(Docs.use((docs) => docs.document(locale, slug)));
  const { html, failures } = await Effect.runPromise(
    HtmlServer.renderToHtml(SiteApp, { route }).pipe(
      Effect.provide([
        Navigate.layer.pipe(Layer.provideMerge(Router.static({ routes: SiteRoute, url }))),
        DocsDocument.toLayer(() => Effect.succeed(data)),
      ]),
    ),
  );
  expect(failures).toHaveLength(0);
  return { data, html };
};

it.each(["en", "fr"] as const)(
  "renders %s article content and working section targets before hydration",
  async (locale) => {
    const { data, html } = await renderArticle(locale, "setup");
    expect(html).toContain("data-markdown-prose");
    expect(html).toContain("<pre");
    expect(html).toContain(`href="/${locale}/docs/proxy"`);
    for (const heading of data.page!.headings) expect(html).toContain(`id="${heading.id}"`);
  },
);

it("opens Signin with React usage and a mount point for the HTML demo", async () => {
  const { html } = await renderArticle("en", "signin");
  expect(html).toContain("data-live-preview");
  expect(html).toContain("@krak-stack/auth/signin/react");
  expect(html.indexOf(">React<")).toBeGreaterThan(0);
  expect(html.indexOf(">Effect UI HTML<")).toBeGreaterThan(html.indexOf(">React<"));
});
