import { it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlPlay } from "effect/ui/html/testing";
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
