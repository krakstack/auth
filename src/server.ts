/// <reference types="effect/ui/html/HtmlServerViteDocument" />
import "./instrumentation";
import { Effect, Layer, Option } from "effect";
import { Router } from "effect/ui";
import { HttpEffect, HttpRouter, HttpServer } from "effect/http";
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
import { docsRuntime } from "./lib/docs.server";
import { sitemapResponse } from "./routes/sitemap";
import { llmsResponse } from "./routes/llms";
import { apiHandler, initializeApi, disposeApi } from "./api-handler.server";
import {
  oauthAuthorizationServerHandler,
  openIdConfigurationHandler,
} from "./services/auth/metadata.server";

const handle = async (request: Request) => {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path.startsWith("/api/")) return apiHandler(request);
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response(null, { status: 405 });
  if (path === "/.well-known/openid-configuration") return openIdConfigurationHandler(request);
  if (
    path === "/.well-known/oauth-authorization-server" ||
    path === "/.well-known/oauth-authorization-server/api/auth"
  )
    return oauthAuthorizationServerHandler(request);
  if (path === "/sitemap.xml") return sitemapResponse();
  if (path === "/llms.txt") return llmsResponse();
  return paraglideMiddleware(request, async ({ locale }) => {
    const localized = localizeUrl(url, { locale });
    if (path !== localized.pathname) return Response.redirect(localized, 307);
    const match = SiteRoute.parse(path);
    if (Option.isNone(match) || (match.value._tag === "Previews" && !import.meta.env.DEV))
      return new Response(null, { status: 404 });
    const route = match.value;
    const canonicalPath = route._tag === "Home" ? `/${locale}/` : path.replace(/\/+$/, "");
    if (path !== canonicalPath) {
      localized.pathname = canonicalPath;
      return Response.redirect(localized, 307);
    }
    if (route._tag === "LegacyClients")
      return Response.redirect(new URL(`/${locale}/admin/projects`, url));
    if (route._tag === "Deliveries" && url.searchParams.get("tab") === "settings")
      return Response.redirect(
        new URL(
          `/${locale}/admin/projects/${encodeURIComponent(route.params.projectId)}/settings#webhooks`,
          url,
        ),
      );
    if (route._tag === "LegacyWebhook")
      return Response.redirect(
        new URL(
          `/${locale}/admin/projects/${encodeURIComponent(route.params.projectId)}/webhooks`,
          url,
        ),
      );
    const headers = {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
    };
    const input = docsRequest(route);
    const data = input
      ? await docsRuntime.runPromise(Docs.use((docs) => docs.document(locale, input.slug)))
      : { links: [], page: undefined, redirectTo: undefined };
    if (data.redirectTo)
      return Response.redirect(new URL(localizeHref(data.redirectTo, { locale }), url), 301);
    const rendered = await Effect.runPromise(
      HtmlServer.renderToHtml(SiteApp, {
        route,
        adminOrganizationId: process.env.VITE_KRAKSTACK_AUTH_ORGANIZATION_ID,
        initialPlatform: readDocsPlatform(request.headers.get("cookie") ?? ""),
      }).pipe(
        Effect.provide([
          Navigate.layer.pipe(Layer.provideMerge(Router.static({ routes: SiteRoute, url: path }))),
          DocsDocument.toLayer(() => Effect.succeed(data)),
        ]),
      ),
      { signal: request.signal },
    );
    return new Response(document(rendered), { status: input && !data.page ? 404 : 200, headers });
  });
};
export const prerender: string[] = [];
export default Layer.merge(
  HttpRouter.add("*", "*", HttpEffect.fromWebHandler(handle)),
  Layer.effectDiscard(
    Effect.acquireRelease(Effect.promise(initializeApi), () => Effect.promise(disposeApi)),
  ),
).pipe(Layer.provide(HttpServer.layerServices));
