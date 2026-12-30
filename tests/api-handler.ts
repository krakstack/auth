import { Layer } from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import { afterAll } from "vitest";
import { apiRoutes, authServices } from "@/http";

const api = HttpRouter.toWebHandler(
  apiRoutes.pipe(
    Layer.provideMerge(authServices),
    Layer.provide(HttpServer.layerServices),
  ),
);
afterAll(() => api.dispose());
export const apiHandler = api.handler;
