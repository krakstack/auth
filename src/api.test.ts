import { describe, expect, it } from "@effect/vitest";

import { KrakstackAuthApi } from "./api";
import { LocaleMiddleware } from "./lib/localization";
import {
  AdminAuthMiddleware,
  ServiceApiKeyMiddleware,
} from "./services/auth/middleware";

describe("KrakstackAuthApi", () => {
  it("scopes locale, admin and service-key middleware to their groups", () => {
    for (const group of Object.values(KrakstackAuthApi.groups)) {
      const localized = [
        "authExtra",
        "publicOAuthClients",
        "publicProjects",
      ].includes(group.identifier);
      const backend = group.identifier.startsWith("backend");
      const admin =
        !localized &&
        !backend &&
        group.identifier !== "health" &&
        group.identifier !== "docs";
      const endpoints = Object.values(group.endpoints);
      expect(endpoints.length).toBeGreaterThan(0);

      for (const endpoint of endpoints) {
        expect(
          endpoint.middlewares.has(AdminAuthMiddleware),
          endpoint.path,
        ).toBe(admin);
        expect(
          endpoint.middlewares.has(ServiceApiKeyMiddleware),
          endpoint.path,
        ).toBe(backend);
        expect(
          endpoint.middlewares.has(LocaleMiddleware),
          `${endpoint.method} ${endpoint.path}`,
        ).toBe(localized);
      }
    }
  });
});
