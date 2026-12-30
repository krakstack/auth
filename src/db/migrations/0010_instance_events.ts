import { Config, Effect } from "effect";
import { SqlClient } from "effect/sql";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const legacyId = yield* Config.String("VITE_KRAKSTACK_AUTH_ORGANIZATION_ID").pipe(
    Config.withDefault(""),
  );
  // Preserve the historical audit and analytics partition on upgrades.
  yield* sql`CREATE TABLE auth_instance (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    event_organization_id text NOT NULL
  )`;
  yield* sql`INSERT INTO auth_instance (event_organization_id) VALUES (${legacyId || "auth"})`;
});
