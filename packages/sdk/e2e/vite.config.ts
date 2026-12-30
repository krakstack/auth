import { Effect, Path } from "effect";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const fileURLToPath = (url: URL) =>
  Effect.runSync(Path.Path.use((path) => path.fromFileUrl(url)).pipe(Effect.provide(Path.layer)));

export default defineConfig({
  envDir: false,
  cacheDir: "../../tmp/e2e-vite",
  optimizeDeps: {
    // Discover lazy preview dependencies before Chromium requests the first fixture.
    entries: [
      "e2e/fixtures/*.html",
      "src/components/{organization-switcher,user-button}/html.preview.ts",
    ],
    include: [
      "@krak-stack/registry > lucide",
      "@inlang/paraglide-js/urlpattern-polyfill",
      "effect",
      "effect/http",
      "effect/http-api",
      "effect/reactivity",
      "effect/ui",
      "effect/ui/html",
      "effect/ui/kit",
      "@effect/ui-devtools",
      "cn",
      "libphonenumber-js/max",
    ],
    exclude: ["@krak-stack/registry"],
  },
  resolve: {
    dedupe: ["effect", "@krak-stack/registry"],
    tsconfigPaths: true,
    alias: {
      "@/paraglide": fileURLToPath(new URL("../../../tmp/e2e-paraglide", import.meta.url)),
      "@": fileURLToPath(new URL("../../../src", import.meta.url)),
    },
  },
  define: {
    "import.meta.env.VITE_KRAKSTACK_AUTH_URL": JSON.stringify("http://127.0.0.1:4179"),
    "import.meta.env.VITE_SITE_URL": JSON.stringify("http://127.0.0.1:4179"),
  },
  plugins: [
    paraglideVitePlugin({
      project: "../../project.inlang",
      outdir: "../../tmp/e2e-paraglide",
      strategy: ["cookie", "baseLocale"],
      cookieName: "locale",
    }),
    tailwindcss(),
  ],
  server: { host: "127.0.0.1", port: 4179, strictPort: true, hmr: false },
});
