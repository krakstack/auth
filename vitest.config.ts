import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@/components/ui": new URL("./packages/sdk/src/react-ui", import.meta.url).pathname,
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
  test: {
    // Transform the SSO package so its dynamic DNS import can use test mocks.
    server: { deps: { inline: ["@better-auth/sso", "@krak-stack/registry"] } },
    include: ["src/**/*.test.ts", "packages/*/src/**/*.test.{ts,tsx}"],
  },
});
