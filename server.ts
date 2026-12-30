import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Config, Effect, Layer } from "effect";
import {
  HttpEffect,
  HttpRouter,
  HttpServerRequest,
  HttpStaticServer,
} from "effect/http";

const entry = "./dist/server/index.js";
const routes = Layer.unwrap(
  Effect.gen(function* () {
    const app: {
      handler: (request: Request) => Promise<Response>;
      dispose: () => Promise<void>;
    } = yield* Effect.promise(() => import(entry));
    yield* Effect.addFinalizer(() => Effect.promise(app.dispose));
    const handle = HttpEffect.fromWebHandler(app.handler);
    const files = yield* HttpStaticServer.make({
      root: "./dist/client",
      index: undefined,
      cacheControl: "public, max-age=3600",
    });
    return Layer.mergeAll(
      HttpStaticServer.layer({
        root: "./dist/client/assets",
        prefix: "/assets",
        cacheControl: "public, max-age=31536000, immutable",
      }),
      HttpRouter.add(
        "*",
        "*",
        HttpServerRequest.HttpServerRequest.use(({ method, url }) =>
          (method === "GET" || method === "HEAD") && !url.startsWith("/api/")
            ? files.pipe(
                Effect.catchReason(
                  "HttpServerError",
                  "RouteNotFound",
                  () => handle,
                ),
              )
            : handle,
        ),
      ),
    );
  }),
);

const server = routes.pipe(
  HttpRouter.serve,
  Layer.provide(
    BunHttpServer.layerConfig({
      port: Config.Port("PORT").pipe(Config.withDefault(3000)),
    }),
  ),
);

Layer.launch(server).pipe(BunRuntime.runMain);
