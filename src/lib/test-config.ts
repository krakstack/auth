import { Config, Effect, Redacted } from "effect";

// Vitest registers suites before test layers are available.
export const hasTestDatabase = Effect.runSync(
  Config.Redacted("TEST_DATABASE_URL").pipe(
    Config.withDefault(Redacted.make("")),
    Effect.map((url) => Redacted.value(url).length > 0),
  ),
);

export const testOrigin = Effect.runSync(
  Config.String("VITE_SITE_URL").pipe(Config.withDefault("http://localhost:3001")),
);

export const testEventOrganizationId = Effect.runSync(
  Config.String("VITE_KRAKSTACK_AUTH_ORGANIZATION_ID").pipe(Config.withDefault("auth")),
);
