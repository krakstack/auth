import {
  Config,
  Context,
  Effect,
  Layer,
  ManagedRuntime,
  Option,
  Redacted,
  Schema,
  String,
} from "effect";
import { PgClient } from "@effect/sql-pg";
import { SqlClient, SqlSchema } from "effect/sql";
import { effectPostgresDialect } from "@/lib/kysely-postgres";
import { migrate } from "@/db/migrate";
import { nodeEnvironment } from "@/lib/server-config";
import { databaseTypes } from "./database-timestamps";

const DatabasePoolSize = Schema.FiniteFromString.check(
  Schema.isBetween({ minimum: 1, maximum: 100 }),
).annotate({ identifier: "DatabasePoolSize" });

const databasePoolSize = Effect.runSync(
  Config.option(Config.schema(DatabasePoolSize, "DATABASE_POOL_SIZE")).pipe(
    Effect.map(Option.getOrUndefined),
  ),
);

const naming = {
  transformQueryNames: String.camelToSnake,
  transformResultNames: String.snakeToCamel,
  transformJson: false,
};

export class InstanceEvents extends Context.Service<InstanceEvents, string>()("Auth/InstanceEvents") {}
const databaseRuntime = ManagedRuntime.make(
  Layer.effect(InstanceEvents, Effect.gen(function* () {
    yield* migrate;
    const sql = yield* SqlClient.SqlClient;
    const row = yield* SqlSchema.findOne({
      Request: Schema.Void,
      Result: Schema.Struct({ eventOrganizationId: Schema.NonEmptyString }).annotate({
        identifier: "InstanceEvents",
      }),
      execute: () => sql`SELECT event_organization_id FROM auth_instance WHERE singleton`,
    })(undefined);
    return row.eventOrganizationId;
  })).pipe(
    Layer.provideMerge(
      PgClient.layerConfig({
        url: Config.Redacted(
          nodeEnvironment() === "test" ? "TEST_DATABASE_URL" : "DATABASE_URL",
        ),
        applicationName: Config.succeed("krakstack-auth"),
        connectTimeout: Config.succeed("5 seconds"),
        acquireTimeout: Config.succeed("5 seconds"),
        types: Config.succeed(databaseTypes),
        idleTimeout: Config.succeed("30 seconds"),
        ...(databasePoolSize === undefined
          ? {}
          : { maxConnections: Config.succeed(databasePoolSize) }),
        startupParameters: Config.succeed({ TimeZone: "UTC" }),
        transformQueryNames: Config.succeed(naming.transformQueryNames),
        transformResultNames: Config.succeed(naming.transformResultNames),
        transformJson: Config.succeed(naming.transformJson),
      }),
    ),
  ),
);

export const databaseDialect = effectPostgresDialect(databaseRuntime);

// Request layers and independently built runtimes borrow the same SQL client.
// Only the database runtime owns the pool and runs migrations.
export const sqlLayer = Layer.effectContext(
  Effect.suspend(() => databaseRuntime.contextEffect),
);

// All administrators share one history, independent of their active organization.
export const eventOrganizationId = Effect.serviceOption(InstanceEvents).pipe(
  Effect.flatMap(Option.match({
    onSome: Effect.succeed,
    onNone: () => InstanceEvents.pipe(Effect.provide(sqlLayer)),
  })),
);

const pgLayer = (url: Redacted.Redacted) =>
  Layer.effectDiscard(migrate).pipe(
    Layer.provideMerge(
      PgClient.layer({
        url,
        applicationName: "krakstack-auth-test",
        connectTimeout: "5 seconds",
        acquireTimeout: "5 seconds",
        types: databaseTypes,
        idleTimeout: "30 seconds",
        maxConnections: databasePoolSize,
        startupParameters: { TimeZone: "UTC" },
        ...naming,
      }),
    ),
  );

const pgLayerFromConfig = (name: string) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const url = yield* Config.Redacted(name);
      return pgLayer(url);
    }),
  );

export const sqlTestLayer = pgLayerFromConfig("TEST_DATABASE_URL");

export const runWithDatabase = <A, E>(
  effect: Effect.Effect<A, E, SqlClient.SqlClient>,
) => databaseRuntime.runPromise(effect);

let disposePromise: Promise<void> | undefined;
export const disposeDatabase = () =>
  (disposePromise ??= databaseRuntime.dispose());

if (import.meta.hot) import.meta.hot.dispose(disposeDatabase);
