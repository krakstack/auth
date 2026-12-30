import { hasTestDatabase } from "@/lib/test-config";
import { describe, expect, it } from "@effect/vitest";

import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { runWithDatabase, sqlLayer } from "@/services/database";

describe.skipIf(!hasTestDatabase)("database runtime", () => {
  it.effect(
    "shares one usable SQL client across imperative calls and separate request scopes",
    () =>
      Effect.gen(function* () {
        const fromRequest = SqlClient.SqlClient.pipe(Effect.provide(sqlLayer));
        const [imperative, firstRequest] = yield* Effect.all(
          [Effect.promise(() => runWithDatabase(SqlClient.SqlClient)), fromRequest],
          { concurrency: 2 },
        );
        const secondRequest = yield* fromRequest;

        expect(firstRequest).toBe(imperative);
        expect(secondRequest).toBe(imperative);
        const rows = yield* Effect.promise(() =>
          runWithDatabase(Effect.flatMap(SqlClient.SqlClient, (sql) => sql`SELECT 1 AS value`)),
        );
        expect(rows).toEqual([{ value: 1 }]);
      }),
  );
});
