import { expect, it } from "@effect/vitest";
import { fileURLToPath } from "node:url";

it("bundles the SDK React components with the host's shadcn alias", async () => {
  const entrypoints = Array.from(
    new Bun.Glob("*/react.{ts,tsx}").scanSync({
      cwd: fileURLToPath(new URL(".", import.meta.url)),
      absolute: true,
    }),
  );
  expect(entrypoints.length).toBeGreaterThan(0);
  const result = await Bun.build({
    entrypoints,
    tsconfig: fileURLToPath(new URL("../../tsconfig.json", import.meta.url)),
    splitting: true,
    naming: "[dir]/[name].[ext]",
    plugins: [
      {
        name: "shadcn",
        setup(build) {
          build.onResolve({ filter: /^@\/components\/ui\// }, ({ path }) => ({
            path: fileURLToPath(
              new URL(`../react-ui/${path.split("/").pop()}.tsx`, import.meta.url),
            ),
          }));
        },
      },
    ],
  });
  expect(result.success).toBe(true);
});

it("bundles all SDK HTML components without React", async () => {
  const entrypoints = Array.from(
    new Bun.Glob("*/html.ts").scanSync({
      cwd: fileURLToPath(new URL(".", import.meta.url)),
      absolute: true,
    }),
  );
  expect(entrypoints.length).toBeGreaterThan(0);
  const result = await Bun.build({
    entrypoints,
    tsconfig: fileURLToPath(new URL("../../tsconfig.json", import.meta.url)),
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
  });
  expect(result.success).toBe(true);
});
