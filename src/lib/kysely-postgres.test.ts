import { hasTestDatabase } from "@/lib/test-config";
import { PgClient } from "@effect/sql-pg";
import { describe, expect, it } from "@effect/vitest";
import { Config, Effect, Layer } from "effect";
import { Kysely, sql } from "kysely";
import { databaseTypes } from "@/services/database-timestamps";
import { effectPostgresDialect } from "./kysely-postgres";

const testDialect = Effect.gen(function* () {
  const context = yield* Layer.build(
    PgClient.layerConfig({
      url: Config.Redacted("TEST_DATABASE_URL"),
      maxConnections: Config.succeed(1),
      acquireTimeout: Config.succeed("1 second"),
      types: Config.succeed(databaseTypes),
    }),
  );
  return {
    dialect: effectPostgresDialect({
      scope: yield* Effect.scope,
      runPromise: Effect.runPromiseWith(context),
    }),
    pg: yield* PgClient.PgClient.pipe(Effect.provide(context)),
  };
});

describe.skipIf(!hasTestDatabase)("Kysely over Effect PostgreSQL", () => {
  it.effect("keeps a transaction on one connection and releases it after commit and rollback", () =>
    Effect.gen(function* () {
      const { dialect, pg } = yield* testDialect;
      yield* Effect.promise(async () => {
        const db = new Kysely<{ items: { id: number } }>({ dialect });
        try {
          await sql`create temporary table items (id int primary key)`.execute(db);
          await db
            .transaction()
            .setIsolationLevel("serializable")
            .execute(async (tx) => {
              const insert = await tx
                .insertInto("items")
                .values({ id: 1 })
                .executeTakeFirstOrThrow();
              expect(insert.numInsertedOrUpdatedRows).toBe(1n);
            });
          await expect(
            db.transaction().execute(async (tx) => {
              await tx.insertInto("items").values({ id: 2 }).execute();
              await tx.insertInto("items").values({ id: 1 }).execute();
            }),
          ).rejects.toMatchObject({ code: "23505" });
          await expect(
            db.transaction().execute(async (tx) => {
              await expect(sql`select 1 / 0`.execute(tx)).rejects.toMatchObject({ code: "22012" });
            }),
          ).rejects.toThrow("rolled back");
          expect(await db.selectFrom("items").selectAll().execute()).toEqual([{ id: 1 }]);
          await sql`insert into items select generate_series(2, 20)`.execute(db);
          const rows = db.selectFrom("items").selectAll().orderBy("id").stream(2);
          expect((await rows.next()).value).toEqual({ id: 1 });
          await rows.return?.();
          const deleted = await db.deleteFrom("items").executeTakeFirstOrThrow();
          expect(deleted.numDeletedRows).toBe(20n);
        } finally {
          await db.destroy();
        }
      });
      expect(yield* pg.poolStats).toMatchObject({ used: 0 });
      expect(yield* pg`select 1 as ok`).toEqual([{ ok: 1 }]);
    }).pipe(Effect.scoped),
  );

  it.effect("preserves raw names, UTC timestamps, JSON, arrays and savepoints", () =>
    Effect.gen(function* () {
      const { dialect } = yield* testDialect;
      yield* Effect.promise(async () => {
        const db = new Kysely<never>({ dialect });
        try {
          const tx = await db.startTransaction().execute();
          try {
            const saved = await tx.savepoint('point"1').execute();
            await expect(sql`select 1 / 0`.execute(saved)).rejects.toMatchObject({ code: "22012" });
            await saved.rollbackToSavepoint('point"1').execute();
            await saved.releaseSavepoint('point"1').execute();
            const values = ["NULL", "one,two", 'a"b'];
            const json = { items: values };
            const result = await sql`select timestamp '2026-11-09 17:52:41.328' as created_at,
          '-infinity'::timestamp as expired, ${values}::text[] as names, ${json}::jsonb as data`.execute(
              tx,
            );
            expect(result.rows).toEqual([
              {
                created_at: new Date("2026-11-09T17:52:41.328Z"),
                expired: -Infinity,
                names: values,
                data: json,
              },
            ]);
          } finally {
            await tx.rollback().execute();
          }
        } finally {
          await db.destroy();
        }
      });
    }).pipe(Effect.scoped),
  );
});
