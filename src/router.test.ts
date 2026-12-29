import { expect, it } from "@effect/vitest";
import { Option, Schema, Struct } from "effect";
import { AdminRoutes, AuthRoutes, ProjectRoutes, SiteRoute } from "./router";
import { destination } from "./navigation";

it("keeps SDK navigation local without changing signed parameters or external callbacks", () => {
  const current = new URL("https://auth.example/fr/sign-in");
  const query = "?a=x%20y&a=two+words&signature=ab%2B%3D#section";
  expect(destination(`/admin${query}`, current, "fr")).toBe(`/fr/admin${query}`);
  expect(destination(`${current.origin}/en/docs${query}`, current, "fr")).toBe(`/en/docs${query}`);
  expect(destination(`/api/auth/oauth2/authorize${query}`, current, "fr")).toBe(
    `${current.origin}/api/auth/oauth2/authorize${query}`,
  );
  expect(destination("https://app.example/admin", current, "fr")).toBe("https://app.example/admin");
});

it.each(["en", "fr"] as const)("routes %s admin pages through the admin layout", (locale) => {
  const paths = {
    Dashboard: "",
    Projects: "/projects",
    Domains: "/domains",
    Webhooks: "/webhooks",
    Keys: "/api-keys",
    Users: "/users",
    Organizations: "/organizations",
    Audit: "/audit",
  };
  for (const [tag, suffix] of Object.entries(paths)) {
    const path = `/${locale}/admin${suffix}`;
    const route = Option.getOrThrow(SiteRoute.parse(path));
    expect(route._tag).toBe(tag);
    expect(Schema.is(AdminRoutes)(route)).toBe(true);
    expect(Schema.is(ProjectRoutes)(route)).toBe(false);
    expect(SiteRoute.printPath(route)).toBe(path);
  }
});

it("round-trips nested project pages with an encoded project ID", () => {
  const params = { locale: "fr", projectId: "équipe nord" } as const;
  for (const tag of Struct.keys(ProjectRoutes.routes)) {
    const path = ProjectRoutes[tag].href({ params });
    expect(path).toContain(`/fr/admin/projects/${encodeURIComponent(params.projectId)}`);
    const route = Option.getOrThrow(SiteRoute.parse(path));
    expect(route).toMatchObject({ _tag: tag, params });
    expect(Schema.is(AdminRoutes)(route)).toBe(true);
  }
});

it("keeps authentication pages outside the admin gate", () => {
  for (const tag of Struct.keys(AuthRoutes.routes)) {
    const path = AuthRoutes[tag].href({ params: { locale: "en" } });
    const route = Option.getOrThrow(SiteRoute.parse(path));
    expect(route._tag).toBe(tag);
    expect(Schema.is(AdminRoutes)(route)).toBe(false);
  }
  expect(Option.isNone(SiteRoute.parse("/en/admin/projects/app/unknown"))).toBe(true);
});
