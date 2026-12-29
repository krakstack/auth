import { Effect, Layer, Schema } from "effect";
import { Router } from "effect/ui";
import { BrowserRouter, HtmlHydrate } from "effect/ui/html";
import { docsBrowserDocumentLayer } from "@krak-stack/registry/docs/client";
import { BrowserRoutes, SiteRoute } from "./router";
import { SiteApp } from "./site-app";
import { Navigate } from "./navigation";
import { telemetry } from "./lib/api-runtime";

const State = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));
const mount = Effect.gen(function* () {
  const element = document.getElementById("app");
  if (!element) return;
  const inspector = import.meta.env.DEV
    ? (yield* Effect.promise(() => import("@effect/ui-devtools"))).DevTools.layer({
        server: "http://127.0.0.1:4774",
      })
    : Layer.empty;
  const ui = HtmlHydrate.hydrate(
    SiteApp,
    Router.props(SiteRoute),
    element,
    yield* Schema.decodeUnknownEffect(State)(document.getElementById("state")?.textContent),
  );
  const app = ui.pipe(
    Layer.provide([
      Navigate.layer.pipe(
        Layer.provideMerge(BrowserRouter.layer({ routes: BrowserRoutes, restore: false })),
      ),
      docsBrowserDocumentLayer,
      inspector,
    ]),
  );
  return yield* Layer.launch(Layer.merge(app, telemetry));
});
Effect.runFork(mount.pipe(Effect.tapCause(Effect.logError)));
