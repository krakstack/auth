import * as Docker from "@alchemy.run/docker";
import * as Alchemy from "alchemy";
import * as Command from "alchemy/Command";
import { Config, Effect, Layer } from "effect";
import { postgres } from "./stacks/postgres";
import { LocalAdmin } from "./stacks/local-admin";

export default Alchemy.Stack(
  "KrakStackAuthDev",
  {
    providers: Layer.mergeAll(
      Docker.providers(),
      Alchemy.RandomProvider(),
      Command.providers(),
    ),
    state: Alchemy.localState(),
  },
  Effect.gen(function* () {
    const port = yield* Config.Port("PORT").pipe(Config.withDefault(3001));
    const origin = `http://localhost:${port}`;
    const database = yield* postgres("auth", 15434);
    const organizationId =
      process.env.VITE_KRAKSTACK_AUTH_ORGANIZATION_ID || "local";
    const email = process.env.LOCAL_ADMIN_EMAIL?.trim().toLowerCase();
    const auth = yield* Command.Dev("Auth", {
      command: "bun --bun vite dev --host 127.0.0.1 --strictPort",
      port,
      env: {
        NODE_ENV: "development",
        DATABASE_URL: database,
        // Preserve the key used for existing sessions and encrypted SSO settings.
        APP_SECRET: yield* Alchemy.makeRandom("SessionSecret"),
        VITE_SITE_URL: origin,
        VITE_KRAKSTACK_AUTH_ORGANIZATION_ID: email
          ? yield* LocalAdmin({ url: database, email, organizationId })
          : organizationId,
        AUTH_WORKFLOW_RUNNER: "single",
        OTEL_SERVICE_NAME: "krakstack-auth-local",
        OTEL_SDK_DISABLED: "true",
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://localhost:4318",
      },
    });
    return { url: auth.url };
  }),
);
