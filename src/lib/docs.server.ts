import { BunFileSystem } from "@effect/platform-bun";
import { Docs } from "@krak-stack/registry/docs";
import { Layer } from "effect";

export const docsLayer = Docs.layer({
  contentDir: import.meta.env.PROD ? "dist/client/content" : "public/content",
  cache: import.meta.env.PROD,
}).pipe(Layer.provide(BunFileSystem.layer));
