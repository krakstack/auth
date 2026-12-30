import "./instrumentation";
import { Layer } from "effect";
import { HttpEffect, HttpRouter, HttpServer } from "effect/http";
import { apiHandler, apiLifecycle } from "./api-handler.server";
import { siteHandler } from "./site-handler.server";

const handle = HttpEffect.fromWebHandler((request) => {
  const url = new URL(request.url);
  return url.pathname.startsWith("/api/")
    ? apiHandler(request)
    : siteHandler(request, url);
});

export const prerender: string[] = [];
export default HttpRouter.add("*", "*", handle).pipe(
  Layer.provide([apiLifecycle, HttpServer.layerServices]),
);
