import { expect, it } from "@effect/vitest";
import { BunServices } from "@effect/platform-bun";
import { Effect, FileSystem, Path } from "effect";
// oxlint-disable-next-line krak-stack/no-runtime-imports -- These boundary tests exercise Bun's bundler plugins.
import { build as bundle } from "bun";

const inputs = Effect.fnUntraced(function* (pattern: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* path.fromFileUrl(new URL(".", import.meta.url));
  const files = yield* fs.glob(pattern, { root });
  const entrypoints = files.map((file) => path.resolve(root, file));
  expect(entrypoints.length).toBeGreaterThan(0);
  return { entrypoints, tsconfig: path.resolve(root, "../../tsconfig.json"), root, path };
});

it.effect("bundles the SDK React components with the host's shadcn alias", () =>
  Effect.gen(function* () {
    const { entrypoints, tsconfig, root, path } = yield* inputs("*/react.{ts,tsx}");
    const result = yield* Effect.promise(() =>
      bundle({
        entrypoints,
        tsconfig,
        splitting: true,
        naming: "[dir]/[name].[ext]",
        plugins: [
          {
            name: "shadcn",
            setup(build) {
              build.onResolve({ filter: /^@\/components\/ui\// }, ({ path: specifier }) => ({
                path: path.resolve(root, `../react-ui/${path.basename(specifier)}.tsx`),
              }));
            },
          },
        ],
      }),
    );
    expect(result.success).toBe(true);
  }).pipe(Effect.provide(BunServices.layer)),
);

it.effect("bundles all SDK HTML components without React", () =>
  Effect.gen(function* () {
    const { entrypoints, tsconfig } = yield* inputs("*/html.ts");
    const result = yield* Effect.promise(() =>
      bundle({
        entrypoints,
        tsconfig,
        splitting: true,
        naming: "[dir]/[name].[ext]",
        plugins: [
          {
            name: "reject-react",
            setup(build) {
              build.onResolve({ filter: /^(react|react-dom)(\/|$)/ }, ({ path, importer }) => {
                throw new Error(`Unexpected React import "${path}" in ${importer}`);
              });
            },
          },
        ],
      }),
    );
    expect(result.success).toBe(true);
  }).pipe(Effect.provide(BunServices.layer)),
);
