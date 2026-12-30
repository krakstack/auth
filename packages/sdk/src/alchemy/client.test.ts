import { describe, expect, it } from "@effect/vitest";
import * as Interaction from "alchemy/Interaction";
import { inMemoryState } from "alchemy/State";
import { Effect, Redacted, Schema } from "effect";
import { vi } from "vitest";
import { makeClient, origin } from "./client.js";

describe("Auth admin login", () => {
  it("accepts local ports and rejects insecure remote origins", () => {
    expect(origin("localhost:3001")).toBe("http://localhost:3001");
    expect(origin("https://auth.example.com/")).toBe(
      "https://auth.example.com",
    );
    expect(() => origin("http://auth.example.com")).toThrow();
    expect(() => origin("https://user:pass@auth.example.com")).toThrow();
  });

  it.effect("keeps request context on transport and HTTP failures", () =>
    Effect.gen(function* () {
      const fetch = vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(new Response(null, { status: 403 }));
      vi.stubGlobal("fetch", fetch);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          vi.unstubAllGlobals();
        }),
      );
      const client = yield* makeClient({
        backend: { url: "localhost:3001", adminKey: Redacted.make("test-key") },
      });
      expect(
        yield* Effect.flip(client.remove("admin/projects/one")),
      ).toMatchObject({
        _tag: "KrakstackAuthError",
        message:
          "Cannot reach http://localhost:3001 (DELETE admin/projects/one)",
      });
      expect(
        yield* Effect.flip(client.remove("admin/projects/two")),
      ).toMatchObject({
        _tag: "KrakstackAuthError",
        message:
          "DELETE admin/projects/two: HTTP 403. Sign in as an administrator or check the backend admin key.",
      });
    }).pipe(
      Effect.scoped,
      Effect.provideService(
        Interaction.Interaction,
        Interaction.makeNonInteractive(),
      ),
      Effect.provide(inMemoryState()),
    ),
  );

  it.effect(
    "logs in once, checks admin access and forwards only the session cookie",
    () => {
      const interaction = Interaction.makeNonInteractive();
      const login = vi.fn(() => Effect.succeed("admin@example.com"));
      const send = vi.fn((url: string | URL, init: RequestInit) => {
        expect(init.redirect).toBe("error");
        if (String(url).endsWith("/sign-in/email")) {
          expect(init.method).toBe("POST");
          return Promise.resolve(
            new Response("{}", {
              headers: {
                "set-cookie":
                  "krakstack-auth.session_token=test; HttpOnly; Path=/",
              },
            }),
          );
        }
        expect(new Headers(init.headers).get("cookie")).toBe(
          "krakstack-auth.session_token=test",
        );
        return Promise.resolve(Response.json([]));
      });
      return Effect.gen(function* () {
        vi.stubGlobal("fetch", send);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            vi.unstubAllGlobals();
          }),
        );
        const client = yield* makeClient({ url: "localhost:3001" });
        expect(yield* client.url).toBe("http://localhost:3001");
        yield* Effect.all(
          [
            client.json(Schema.Array(Schema.String), "GET", "admin/domains"),
            client.json(Schema.Array(Schema.String), "GET", "admin/projects"),
          ],
          { concurrency: 2 },
        );
        expect(login).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledTimes(4);
      }).pipe(
        Effect.scoped,
        Effect.provideService(Interaction.Interaction, {
          ...interaction,
          prompt: {
            ...interaction.prompt,
            text: login,
            password: () => Effect.succeed("test-password"),
          },
        }),
        Effect.provide(inMemoryState()),
      );
    },
  );
});
