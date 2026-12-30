import { defineConfig, devices } from "@playwright/test";
import { Config, Effect } from "effect";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(Effect.runSync(Config.String("CI").pipe(Config.withDefault("")))),
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4179",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "bun --bun vite --config e2e/vite.config.ts",
    url: "http://127.0.0.1:4179/e2e/fixtures/auth-settings.html",
    reuseExistingServer: false,
  },
});
