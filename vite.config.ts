import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import { paraglideVitePlugin } from "@inlang/paraglide-js";

import { plugin as effectUi } from "effect/ui/html/HtmlServerVite";
import tailwindcss from "@tailwindcss/vite";

const config = defineConfig({
  build: { outDir: "dist/client" },
  ssr: { noExternal: ["@krak-stack/registry"] },
  optimizeDeps: {
    // Prebundle the registry's icon barrel and keep all Effect clients on one runtime.
    include: [
      "@krak-stack/registry > lucide",
      "@effect/ui-devtools",
      "@tanstack/highlight",
      "@tanstack/highlight/core",
      "@tanstack/highlight/theme",
      "@tanstack/highlight/themes/github-dark",
      "@tanstack/highlight/themes/github-light",
      "effect",
      "effect/Data",
      "effect/crypto",
      "effect/encoding",
      "effect/http",
      "effect/http-api",
      "effect/observability",
      "effect/reactivity",
      "effect/ui",
      "effect/ui/html",
      "effect/ui/kit",
    ],
    exclude: [
      "@aws-sdk/credential-provider-web-identity",
      "@aws-sdk/credential-providers",
      "@distilled.cloud/aws",
      "@krak-stack/registry",
    ],
  },
  resolve: {
    dedupe: ["effect", "@krak-stack/registry"],
    alias: [
      {
        find: /^@krak-stack\/auth$/,
        replacement: fileURLToPath(new URL("./packages/sdk/src/index.ts", import.meta.url)),
      },
      {
        find: /^@krak-stack\/auth\/schema$/,
        replacement: fileURLToPath(new URL("./packages/sdk/src/schema.ts", import.meta.url)),
      },
      {
        find: /^@krak-stack\/auth\/admin$/,
        replacement: fileURLToPath(
          new URL("./packages/sdk/src/admin/api.group.ts", import.meta.url),
        ),
      },
      {
        find: /^@krak-stack\/auth\/extra$/,
        replacement: fileURLToPath(
          new URL("./packages/sdk/src/extra/api.group.ts", import.meta.url),
        ),
      },
      {
        find: /^@krak-stack\/auth\/auth$/,
        replacement: fileURLToPath(
          new URL("./packages/sdk/src/auth/api.group.ts", import.meta.url),
        ),
      },
      {
        find: /^@krak-stack\/auth\/api$/,
        replacement: fileURLToPath(new URL("./packages/sdk/src/api.ts", import.meta.url)),
      },
      {
        find: /^@krak-stack\/auth\/server$/,
        replacement: fileURLToPath(new URL("./packages/sdk/src/server/index.ts", import.meta.url)),
      },
      {
        find: "@",
        replacement: fileURLToPath(new URL("./src", import.meta.url)),
      },
    ],
    tsconfigPaths: true,
  },
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT) || 3000,
    allowedHosts: [".kokobi.test"],
    cors: false,
  },
  plugins: [
    {
      name: "auth-table-controls",
      enforce: "pre",
      // Scope the site's split Sort/Columns menus to DataTable. The SDK
      // and other registry consumers keep the stock ViewButton.
      resolveId(source, importer) {
        if (
          source === "@krak-stack/registry/data-table/html" &&
          (importer?.endsWith("/audit-log-table/html/index.js") ||
            importer?.endsWith("/webhook-delivery-table/html/index.js"))
        )
          return fileURLToPath(new URL("./src/components/page-table.ts", import.meta.url));
        if (
          source === "@krak-stack/registry/view/html" &&
          importer?.endsWith("/data-table/html/index.js")
        )
          return fileURLToPath(new URL("./src/components/table-view.ts", import.meta.url));
      },
    },
    {
      name: "auth-dev-env",
      configureServer({ config }) {
        // The Vite CLI can run without Bun's automatic .env loading. Keep
        // server settings in process.env and leave Vite's client prefix intact.
        for (const [key, value] of Object.entries(loadEnv(config.mode, config.envDir, ""))) {
          process.env[key] ??= value;
        }
      },
    },
    paraglideVitePlugin({
      project: "./project.inlang",
      outdir: "./src/paraglide",
      strategy: ["url", "cookie", "preferredLanguage", "baseLocale"],
      cookieName: "locale",
      urlPatterns: [
        {
          pattern: "/:path(.*)?",
          localized: [
            ["en", "/en/:path(.*)?"],
            ["fr", "/fr/:path(.*)?"],
          ],
        },
      ],
      routeStrategies: [
        { match: "/api/:path(.*)?", exclude: true },
        { match: "/.well-known/:path(.*)?", exclude: true },
        { match: "/sitemap.xml", exclude: true },
        { match: "/llms.txt", exclude: true },
      ],
    }),
    tailwindcss(),
    effectUi({ entry: "/src/server.ts", serverOutDir: "dist/server" }),
  ],
});

export default config;
