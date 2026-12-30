import { expect, it } from "@effect/vitest";
import { Effect, Redacted } from "effect";
import { TestClock } from "effect/testing";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";
import { afterEach, vi } from "vitest";
import { Navigate } from "@/navigation";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime";
import { adminTestLayer } from "@/testing/admin";
import { Domains } from "./table";

const originalLocale = getLocale;
afterEach(() => {
  overwriteGetLocale(originalLocale);
  vi.unstubAllGlobals();
});

it.effect("replaces the URL when the table emits a search change", () =>
  Effect.gen(function* () {
    overwriteGetLocale(() => "en");
    vi.stubGlobal("location", new URL("https://admin.example.invalid/admin/domains"));
    const changes: string[] = [];
    yield* Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Domains, { scopeKey: "admin" });
      yield* play.type(HtmlLocator.role("searchbox"), "example.org");
      yield* TestClock.adjust("250 millis");
      expect(changes).toEqual(["example.org"]);
    }).pipe(
      Effect.provide([
        adminTestLayer(async () => Response.json([])),
        Navigate.toLayer(({ href, replace }) =>
          Effect.sync(() => {
            expect(replace).toBe(true);
            changes.push(new URL(Redacted.value(href)).searchParams.get("globalFilter") ?? "");
          }),
        ),
      ]),
    );
  }),
);

it.effect("keeps the domains table visible while its rows load", () =>
  Effect.gen(function* () {
    overwriteGetLocale(() => "en");
    vi.stubGlobal("location", new URL("https://admin.example.invalid/admin/domains"));
    const response = Promise.withResolvers<Response>();
    yield* Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Domains, { scopeKey: "admin" });
      const table = Locator.tag("table");
      const busy = Locator.and(table, Locator.attr("aria-busy", "true"));
      yield* play.expect(busy).toExist();
      yield* play.expect(Locator.attr("data-table-slot", "loading")).toHaveCount(4);
      response.resolve(Response.json([]));
      yield* play.expect(busy).toBeAbsent();
      yield* play.expect(table).toExist();
    }).pipe(
      Effect.provide([adminTestLayer(() => response.promise), Navigate.toLayer(() => Effect.void)]),
    );
  }),
);
