import { describe, expect, it } from "@effect/vitest";
import { afterAll, vi } from "vitest";
import { Effect, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { apiHandler } from "@/api-handler.server";
import { sqlTestLayer } from "@/services/database";
import { createAuth } from "./config";

const token = vi.hoisted(() => {
  const value = crypto.randomUUID();
  vi.stubEnv("AUTH_ADMIN_KEY", value);
  return value;
});
afterAll(() => {
  vi.unstubAllEnvs();
});
const origin = "https://localhost:3001";
const call = (
  path: string,
  headers: Record<string, string>,
  method = "GET",
  body?: unknown,
) =>
  Effect.promise(() =>
    apiHandler(
      new Request(`${origin}/api/auth/${path}`, {
        method,
        headers: {
          origin,
          host: "localhost:3001",
          ...headers,
          "content-type": "application/json",
        },
        body: body === undefined ? null : JSON.stringify(body),
      }),
    ),
  );

describe.skipIf(!process.env.TEST_DATABASE_URL)("Auth management", () => {
  it.effect(
    "limits the configured admin key to management routes and issues a project-scoped service key",
    () =>
      Effect.gen(function* () {
        const admin = { authorization: `Bearer ${token}` };
        expect((yield* call("admin/projects", {})).status).toBe(401);
        expect(
          (yield* call("admin/projects", {
            authorization: `Bearer ${crypto.randomUUID()}`,
          })).status,
        ).toBe(401);
        expect((yield* call("admin/users", admin)).status).toBe(401);
        const created = yield* call("admin/projects", admin, "POST", {
          name: "Test",
          data: {},
        });
        expect(created.status).toBe(200);
        const project = yield* Schema.decodeUnknownEffect(
          Schema.Struct({ id: Schema.String }),
        )(yield* Effect.promise(() => created.json()));
        yield* Effect.addFinalizer(() =>
          call(`admin/projects/${project.id}`, admin, "DELETE"),
        );
        const credentials = yield* call("create-api-key", admin, "POST", {
          name: "Test key",
          configId: "service",
          permissions: { [project.id]: ["auth:proxy"] },
        });
        expect(credentials.status).toBe(200);
        const key = yield* Schema.decodeUnknownEffect(
          Schema.Struct({ id: Schema.String, key: Schema.String }),
        )(yield* Effect.promise(() => credentials.json()));
        yield* Effect.addFinalizer(() =>
          call(`admin/api-keys/${key.id}`, admin, "DELETE"),
        );
        expect(
          (yield* call("admin/projects", {
            authorization: `Bearer ${key.key}`,
          })).status,
        ).toBe(401);
        const auth = createAuth({ allowedHosts: ["localhost:3001"] });
        const verified = yield* Effect.promise(() =>
          auth.api.verifyApiKey({
            body: { key: key.key, configId: "service" },
          }),
        );
        expect(verified.key?.permissions).toEqual({
          [project.id]: ["auth:proxy"],
        });
      }).pipe(Effect.scoped, Effect.provide(sqlTestLayer)),
    30000,
  );

  it.effect(
    "uses normal email login and requires the admin role",
    () =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const auth = createAuth({ allowedHosts: ["localhost:3001"] });
        const ctx = yield* Effect.promise(() => auth.$context);
        const id = crypto.randomUUID(),
          email = `${id}@example.com`,
          password = crypto.randomUUID();
        const now = new Date();
        yield* Effect.promise(() =>
          ctx.adapter.create({
            model: "user",
            forceAllowId: true,
            data: {
              id,
              name: "Admin login test",
              email,
              emailVerified: true,
              role: "user",
              createdAt: now,
              updatedAt: now,
            },
          }),
        );
        yield* Effect.addFinalizer(() =>
          sql`DELETE FROM "user" WHERE id=${id}`.pipe(Effect.orDie),
        );
        const hash = yield* Effect.promise(() => ctx.password.hash(password));
        yield* Effect.promise(() =>
          ctx.internalAdapter.createAccount({
            userId: id,
            accountId: id,
            providerId: "credential",
            password: hash,
            createdAt: now,
            updatedAt: now,
          }),
        );
        const signIn = Effect.gen(function* () {
          const response = yield* call("sign-in/email", {}, "POST", {
            email,
            password,
            rememberMe: false,
          });
          expect(response.status).toBe(200);
          const cookie = response.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .find((value) => value.includes(".session_token="));
          if (!cookie) return yield* Effect.die("Expected a session cookie");
          return yield* call("admin/projects", { cookie });
        });
        expect((yield* signIn).status).toBe(403);
        yield* sql`UPDATE "user" SET role='admin' WHERE id=${id}`;
        expect((yield* signIn).status).toBe(200);
      }).pipe(Effect.scoped, Effect.provide(sqlTestLayer)),
    30000,
  );
});
