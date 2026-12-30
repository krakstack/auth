/// <reference types="effect/ui/html/HtmlServerViteDocument" />
import { Effect, Layer, Option } from "effect";
import { Router } from "effect/ui";
import {
  HttpEffect,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HtmlServer } from "effect/ui/html";
import { document } from "virtual:effect/ui/document";
import { Docs } from "@krak-stack/registry/docs";
import { DocsDocument } from "@krak-stack/registry/docs/client";
import { paraglideMiddleware } from "./paraglide/server";
import { localizeUrl, localizeHref } from "./paraglide/runtime";
import { SiteRoute, docsRequest } from "./router";
import { SiteApp } from "./site-app";
import { readDocsPlatform } from "./routes/public";
import { Navigate } from "./navigation";
import { sitemapResponse } from "./routes/sitemap";
import { llmsResponse } from "./routes/llms";

const renderPage = Effect.fnUntraced(function* (
  docs: Docs["Service"],
  url: URL,
  headers: Headers,
  route: SiteRoute,
) {
  const input = docsRequest(route);
  const data = input
    ? yield* docs.document(input.locale, input.slug)
    : { links: [], page: undefined, redirectTo: undefined };
  if (data.redirectTo) {
    const href = localizeHref(data.redirectTo, { locale: route.params.locale });
    return Response.redirect(new URL(href, url), 301);
  }

  const router = Router.static({ routes: SiteRoute, url: url.pathname });
  const initialPlatform = readDocsPlatform(headers.get("cookie") ?? "");
  const rendered = yield* HtmlServer.renderToHtml(
    SiteApp,
    { route, initialPlatform },
    { includeProps: true },
  ).pipe(
    Effect.provide([
      Navigate.layer.pipe(Layer.provideMerge(router)),
      DocsDocument.toLayer(() => Effect.succeed(data)),
    ]),
  );
  return new Response(document(rendered), {
    status: input && !data.page ? 404 : 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
    },
  });
});

const siteHandler = (docs: Docs["Service"]) => async (request: Request) => {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path.startsWith("/api/")) return new Response(null, { status: 404 });
  return paraglideMiddleware(request, async ({ locale }) => {
    const localized = localizeUrl(url, { locale });
    if (path !== localized.pathname) return Response.redirect(localized, 307);
    const match = SiteRoute.resolve(path);
    if (
      Option.isNone(match) ||
      (match.value.route._tag === "Previews" && !import.meta.env.DEV)
    )
      return new Response(null, { status: 404 });
    const { route, redirected } = match.value;
    const canonicalPath =
      route._tag === "Home" ? `/${locale}/` : path.replace(/\/+$/, "");
    if (path !== canonicalPath) {
      localized.pathname = canonicalPath;
      return Response.redirect(localized, 307);
    }
    if (redirected && route._tag !== "Home") {
      localized.pathname = SiteRoute.printPath(route);
      return Response.redirect(localized);
    }
    if (
      route._tag === "Deliveries" &&
      url.searchParams.get("tab") === "settings"
    )
      return Response.redirect(
        new URL(
          `${SiteRoute.Settings.href({ params: route.params })}#webhooks`,
          url,
        ),
      );
    return Effect.runPromise(renderPage(docs, url, request.headers, route), {
      signal: request.signal,
    });
  });
};

export const siteRoutes = HttpRouter.use(
  Effect.fnUntraced(function* (router) {
    const handle = HttpEffect.fromWebHandler(siteHandler(yield* Docs));
    yield* router.add("GET", "/sitemap.xml", sitemapResponse);
    yield* router.add("GET", "/llms.txt", llmsResponse);
    yield* router.add("GET", "*", handle);
    yield* router.addGlobalMiddleware((app) =>
      HttpServerRequest.HttpServerRequest.use(({ method, url }) =>
        method === "GET" || method === "HEAD" || url.startsWith("/api/")
          ? app
          : Effect.succeed(HttpServerResponse.empty({ status: 405 })),
      ),
    );
  }),
);
