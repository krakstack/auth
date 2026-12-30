import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Config, Effect, Layer } from "effect";
import {
  HttpEffect,
  HttpMiddleware,
  HttpRouter,
  HttpServerResponse,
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
    const compress = HttpMiddleware.compression();
    const files = yield* HttpStaticServer.make({
      root: "./dist/client",
      index: undefined,
      cacheControl: "public, max-age=3600",
    });
    const publicFile = files.pipe(
      Effect.flatMap((file) => compress(Effect.succeed(file))),
      Effect.catchReason("HttpServerError", "RouteNotFound", () => handle),
    );
    const assets = files.pipe(
      Effect.map(
        HttpServerResponse.setHeader(
          "cache-control",
          "public, max-age=31536000, immutable",
        ),
      ),
      compress,
    );
    return HttpRouter.add("*", "*", ({ method, url }) => {
      if ((method !== "GET" && method !== "HEAD") || url.startsWith("/api/"))
        return handle;
      return url.startsWith("/assets/") ? assets : publicFile;
    });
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
