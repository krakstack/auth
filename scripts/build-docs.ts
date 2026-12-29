import { BunRuntime, BunServices } from "@effect/platform-bun";
import {
  loadDocsItems,
  writeDocsItems,
} from "@krak-stack/registry/docs/registry";
import { Effect } from "effect";

BunRuntime.runMain(
  Effect.gen(function* () {
    const pages = yield* loadDocsItems({
      itemsDir: "packages/sdk/src/components",
      packageName: "@krak-stack/auth",
      platforms: [
        { name: "Effect UI HTML", value: "html" },
        { name: "React", value: "react" },
      ],
    });
    yield* writeDocsItems("public/content", pages);
  }).pipe(Effect.provide(BunServices.layer)),
);
