import "./instrumentation";
import { Layer } from "effect";
import { HttpServer } from "effect/http";
import { apiRoutes, authServices } from "./http";
import { siteRoutes } from "./site-server";

export const prerender: string[] = [];

export default Layer.merge(apiRoutes, siteRoutes).pipe(
  Layer.provideMerge(authServices),
  Layer.provide(HttpServer.layerServices),
);
