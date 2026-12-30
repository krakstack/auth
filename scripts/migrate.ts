import { PgClient } from "@effect/sql-pg";
import { Config, Effect, Stdio, String } from "effect";
import * as BunStdio from "@effect/platform-bun/BunStdio";

import { migrate } from "../src/db/migrate";

const args = await Effect.runPromise(
  Stdio.Stdio.use((stdio) => stdio.args).pipe(Effect.provide(BunStdio.layer)),
);
const databaseLayer = PgClient.layerConfig({
  url: Config.Redacted(
    args.includes("--test") ? "TEST_DATABASE_URL" : "DATABASE_URL",
  ),
  transformQueryNames: Config.succeed(String.camelToSnake),
  transformResultNames: Config.succeed(String.snakeToCamel),
  transformJson: Config.succeed(false),
});

const applied = await Effect.runPromise(
  migrate.pipe(Effect.provide(databaseLayer)),
);
Effect.runSync(Effect.log("Applied migrations:", applied));
