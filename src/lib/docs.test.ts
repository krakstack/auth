import { expect, it } from "@effect/vitest";
import { Docs } from "@krak-stack/registry/docs";
import { Effect } from "effect";
import { docsLayer } from "./docs.server";

it.effect("indexes translated guides, SDK descriptions, and legacy URLs", () =>
  Effect.gen(function* () {
    const docs = yield* Docs;
    const catalogs = [];
    for (const locale of ["en", "fr"] as const) {
      const { page, links } = yield* docs.document(locale);
      expect(page?.path).toBe("/docs");
      expect(links.some(({ slug }) => slug === "quickstart")).toBe(true);
      expect((yield* docs.document(locale, "access-control")).redirectTo).toBe("/docs/rbac");
      const signin = yield* docs.document(locale, "signin");
      expect(signin.page?.editSource).toBe(
        `packages/sdk/src/components/signin/description.${locale}.md`,
      );
      expect((yield* docs.search(locale, "oauth")).some(({ slug }) => slug === "oauth")).toBe(true);
      catalogs.push(links.map(({ slug }) => slug).sort());
    }
    expect(catalogs[0]).toEqual(catalogs[1]);
  }).pipe(Effect.provide(docsLayer)),
);
