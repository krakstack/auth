import { PgClient } from "@effect/sql-pg";
import { Action } from "alchemy";
import * as Interaction from "alchemy/Interaction";
import { hashPassword } from "better-auth/crypto";
import { Data, Effect, Redacted, Schedule } from "effect";
import { SqlClient } from "effect/sql";
import { migrate } from "../src/db/migrate";

interface LocalAdminInput {
  readonly url: Redacted.Redacted<string>;
  readonly email: string;
}

class LocalAdminError extends Data.TaggedError("LocalAdminError")<{
  message: string;
}> {}

// Only the local stack calls this action. Never promote an existing account.
export const LocalAdmin = Action(
  "LocalAdmin",
  Effect.fn(function* ({ url, email }: LocalAdminInput) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return yield* new LocalAdminError({
        message: "Set LOCAL_ADMIN_EMAIL to a valid email address.",
      });
    }
    const connection = PgClient.layer({ url, connectTimeout: "2 seconds" });
    yield* SqlClient.SqlClient.use((sql) => sql`SELECT 1`).pipe(
      Effect.provide(connection),
      Effect.retry(Schedule.spaced("250 millis")),
      Effect.timeout("90 seconds"),
    );
    return yield* Effect.gen(function* () {
      yield* migrate;
      const sql = yield* SqlClient.SqlClient;
      const existing = yield* sql`
        SELECT 1 FROM "user" WHERE email = ${email} AND role = 'admin'
      `;
      if (existing.length) return email;
      const password = yield* Interaction.password({
        message: `Choose a local Auth password for ${email}`,
        validate: (value) =>
          value.length >= 12 && value.length <= 128
            ? undefined
            : "Use 12 to 128 characters.",
      });
      const hash = yield* Effect.promise(() => hashPassword(password));
      const userId = crypto.randomUUID();
      yield* sql.withTransaction(
        Effect.gen(function* () {
          yield* sql`LOCK TABLE "user", organization IN SHARE ROW EXCLUSIVE MODE`;
          const occupied =
            yield* sql`SELECT 1 WHERE EXISTS (SELECT FROM "user") OR EXISTS (SELECT FROM organization)`;
          if (occupied.length) {
            return yield* new LocalAdminError({
              message: "Local admin setup requires an empty Auth database.",
            });
          }
          yield* sql`INSERT INTO "user" (id, name, email, email_verified, role)
          VALUES (${userId}, 'Local admin', ${email}, true, 'admin')`;
          yield* sql`INSERT INTO account (id, user_id, account_id, provider_id, password, updated_at)
          VALUES (${crypto.randomUUID()}, ${userId}, ${userId}, 'credential', ${hash}, now())`;
        }),
      );
      return email;
    }).pipe(Effect.provide(connection));
  }),
);
