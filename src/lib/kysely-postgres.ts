import { PgClient, type PgConnection, PgTypes } from "@effect/sql-pg";
import { Effect, Exit, type ManagedRuntime, Schema, Scope, Stream } from "effect";
import type { SqlConnection, SqlError } from "effect/sql";
import {
  CompiledQuery,
  type DatabaseConnection,
  type Dialect,
  type Driver,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type QueryResult,
  validateTransactionSettings,
} from "kysely";

interface DatabaseRuntime {
  readonly scope: Scope.Scope;
  readonly runPromise: ManagedRuntime.ManagedRuntime<PgClient.PgClient, unknown>["runPromise"];
}

// Keep PostgreSQL's SQLSTATE and constraint on errors crossing into Better Auth.
const postgresError = (error: SqlError.SqlError) =>
  error.reason.cause instanceof Error ? error.reason.cause : error;

// Bind plain objects as text so PostgreSQL can infer json, jsonb or text from
// the column. Keep native dates, byte arrays and SQL arrays intact.
const isRecord = Schema.is(Schema.Record(Schema.String, Schema.Unknown));
const encodeJson = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown));
const parameter = (value: unknown) =>
  value instanceof Date ||
  value instanceof Uint8Array ||
  PgTypes.isParameter(value) ||
  !isRecord(value)
    ? value
    : encodeJson(value);

class Connection implements DatabaseConnection {
  constructor(
    readonly connection: SqlConnection.Connection,
    readonly scope: Scope.Closeable,
  ) {}

  async executeQuery<R>(
    query: CompiledQuery,
    options?: { signal?: AbortSignal },
  ): Promise<QueryResult<R>> {
    const raw = this.connection.executeRaw(query.sql, query.parameters.map(parameter));
    // SqlConnection erases the driver-specific raw result type.
    const result = (await Effect.runPromise(
      raw.pipe(Effect.mapError(postgresError), Effect.withSpan("kysely.query")),
      options,
    )) as PgConnection.Result;
    if (result.command === "ROLLBACK" && /^commit\b/i.test(query.sql.trimStart())) {
      throw new Error("PostgreSQL rolled back an aborted transaction on commit");
    }
    return {
      rows: [...result.rows] as R[],
      numAffectedRows: ["INSERT", "UPDATE", "DELETE", "MERGE"].includes(result.command)
        ? BigInt(result.rowCount)
        : undefined,
    };
  }

  async *streamQuery<R>(
    query: CompiledQuery,
    chunkSize: number,
  ): AsyncIterableIterator<QueryResult<R>> {
    const chunks = this.connection
      .executeStream(query.sql, query.parameters.map(parameter), undefined)
      .pipe(
        Stream.mapError(postgresError),
        Stream.rechunk(chunkSize),
        Stream.chunks,
        Stream.toAsyncIterable,
      );
    for await (const rows of chunks) yield { rows: [...rows] as R[] };
  }
}

const command = async (connection: DatabaseConnection, sql: string) => {
  await connection.executeQuery(CompiledQuery.raw(sql));
};

const identifier = (name: string) => `"${name.replaceAll('"', '""')}"`;

const makeDriver = (runtime: DatabaseRuntime): Driver => ({
  // The application's database runtime owns the pool and its lifetime.
  async init() {},
  async destroy() {},
  async acquireConnection(options) {
    // A checkout can span several separate Promise calls, including BEGIN and COMMIT.
    const scope = Scope.forkUnsafe(runtime.scope);
    try {
      const connection = await runtime.runPromise(
        PgClient.PgClient.pipe(
          Effect.flatMap((pg) => pg.reserve),
          Scope.provide(scope),
        ),
        options,
      );
      return new Connection(connection, scope);
    } catch (error) {
      await Effect.runPromise(Scope.close(scope, Exit.die(error)));
      throw error;
    }
  },
  async releaseConnection(connection) {
    if (!(connection instanceof Connection)) throw new Error("Unexpected PostgreSQL connection");
    await Effect.runPromise(Scope.close(connection.scope, Exit.void));
  },
  beginTransaction(connection, { isolationLevel, accessMode }) {
    validateTransactionSettings({ isolationLevel, accessMode });
    const isolation = isolationLevel ? ` ISOLATION LEVEL ${isolationLevel}` : "";
    return command(connection, `BEGIN${isolation}${accessMode ? ` ${accessMode}` : ""}`);
  },
  commitTransaction: (connection) => command(connection, "COMMIT"),
  rollbackTransaction: (connection) => command(connection, "ROLLBACK"),
  savepoint: (connection, name) => command(connection, `SAVEPOINT ${identifier(name)}`),
  rollbackToSavepoint: (connection, name) =>
    command(connection, `ROLLBACK TO SAVEPOINT ${identifier(name)}`),
  releaseSavepoint: (connection, name) =>
    command(connection, `RELEASE SAVEPOINT ${identifier(name)}`),
});

export const effectPostgresDialect = (runtime: DatabaseRuntime): Dialect => ({
  createAdapter: () => new PostgresAdapter(),
  createDriver: () => makeDriver(runtime),
  createIntrospector: (db) => new PostgresIntrospector(db),
  createQueryCompiler: () => new PostgresQueryCompiler(),
});
