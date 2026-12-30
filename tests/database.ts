import * as Docker from "@alchemy.run/docker";
import * as Test from "@alchemy.run/test/Core";
import { PgClient } from "@effect/sql-pg";
import * as Alchemy from "alchemy";
import { Effect, Layer, Redacted, Schedule } from "effect";
import { SqlClient } from "effect/sql";
import type { TestProject } from "vitest/node";
import { migrate } from "../src/db/migrate";
import { postgres } from "../stacks/postgres";

const options = {
  stage: `test-${crypto.randomUUID()}`,
  providers: Layer.merge(Docker.providers(), Alchemy.RandomProvider()),
  state: Alchemy.localState(),
};
const database = Alchemy.Stack(
  "KrakStackAuthTests",
  options,
  Effect.gen(function* () {
    return { url: yield* postgres("auth_test") };
  }),
);

// Vitest global setup owns a single stack across all test files and workers.
export default async function setup(project: TestProject) {
  const teardown = () => Test.run(Test.destroy(options, database), options);
  try {
    const { url } = await Test.run(Test.deploy(options, database), options);
    // Docker reports the published port before PostgreSQL accepts connections.
    await Effect.runPromise(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`SELECT 1`;
      }).pipe(
        Effect.provide(PgClient.layer({ url, connectTimeout: "2 seconds" })),
        Effect.retry(Schedule.spaced("250 millis")),
        Effect.timeout("90 seconds"),
      ),
    );
    await Effect.runPromise(
      migrate.pipe(Effect.provide(PgClient.layer({ url }))),
    );
    project.config.env = {
      ...project.config.env,
      TEST_DATABASE_URL: Redacted.value(url),
      APP_SECRET: crypto.randomUUID(),
      BETTER_AUTH_SECRET: crypto.randomUUID(),
      BETTER_AUTH_URL: "http://localhost:3001",
      BETTER_AUTH_TRUSTED_ORIGINS:
        "http://localhost:3001,http://localhost:3000",
      BETTER_AUTH_VALID_AUDIENCES:
        "http://localhost:3001,http://localhost:3000",
      VITE_SITE_URL: "http://localhost:3001",
      VITE_KRAKSTACK_AUTH_ORGANIZATION_ID: "local",
      OTEL_SERVICE_NAME: "krakstack-auth-test",
      OTEL_SDK_DISABLED: "true",
      OTEL_EXPORTER_OTLP_ENDPOINT: "http://localhost:4318",
      AUTH_WORKFLOW_RUNNER: "single",
    };
    return teardown;
  } catch (error) {
    await teardown();
    throw error;
  }
}
