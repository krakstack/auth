import { describe, expect, it } from "@effect/vitest";
import { afterAll, vi } from "vitest";
import { HttpRouter } from "effect/http";
import routes from "./server";

vi.mock("./instrumentation", () => ({}));
vi.mock("virtual:effect/ui/document", () => ({ document: () => "" }));

const app = HttpRouter.toWebHandler(routes, { disableLogger: true });
afterAll(() => app.dispose());

const origin = "http://localhost:3001";
const request = (path: string, method = "GET", from = origin) =>
  app.handler(
    new Request(origin + path, { method, headers: { origin: from } }),
  );

describe("application router", () => {
  it("handles API preflight and applies origin checks to error responses", async () => {
    const preflight = await request("/api/auth/get-session", "OPTIONS");
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
    expect(preflight.headers.get("access-control-allow-credentials")).toBe(
      "true",
    );
    const missing = await request("/api/missing");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("access-control-allow-origin")).toBe(origin);
    const unauthorized = await request("/api/auth/admin/projects");
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("access-control-allow-origin")).toBe(
      origin,
    );
    const denied = await request(
      "/api/missing",
      "OPTIONS",
      "https://example.invalid",
    );
    expect(denied.headers.has("access-control-allow-origin")).toBe(false);
  });

  it("keeps public routes outside API middleware and preserves redirects", async () => {
    const sitemap = await request("/sitemap.xml");
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers.has("access-control-allow-origin")).toBe(false);
    expect((await request("/llms.txt", "HEAD")).status).toBe(200);
    expect((await request("/llms.txt", "POST")).status).toBe(405);
    const redirect = await request("/en");
    expect(redirect.status).toBe(307);
    expect(redirect.headers.get("location")).toBe(`${origin}/en/`);
  });

  it("serves Scalar and the unified OpenAPI document", async () => {
    const explorer = await request("/api/docs");
    expect(explorer.status).toBe(200);
    expect(explorer.headers.get("content-type")).toContain("text/html");
    const root = await request("/api/openapi.json");
    const spec = await root.json();
    expect(spec).toHaveProperty(["paths", "/api/docs/document", "get"]);
    expect(spec).toHaveProperty(["paths", "/api/users", "get"]);
    expect(spec).toHaveProperty(["paths", "/api/domains", "post"]);
  });

  it("redirects old admin URLs through the localized Effect UI routes", async () => {
    const clients = await request("/fr/admin/oauth/clients");
    expect(clients.headers.get("location")).toBe(`${origin}/fr/admin/projects`);
    const webhooks = await request("/en/admin/webhooks/team%20one");
    expect(webhooks.headers.get("location")).toBe(
      `${origin}/en/admin/projects/team%20one/webhooks`,
    );
    const settings = await request(
      "/en/admin/projects/team%20one/webhooks?tab=settings",
    );
    expect(settings.headers.get("location")).toBe(
      `${origin}/en/admin/projects/team%20one/settings#webhooks`,
    );
  });

  it("preserves localized documentation redirects and page statuses", async () => {
    const api = await request(
      "/api/docs/document?locale=fr&slug=access-control",
    );
    expect(api.status).toBe(200);
    expect(await api.json()).toHaveProperty("redirectTo", "/docs/rbac");
    const redirect = await request("/fr/docs/access-control");
    expect(redirect.status).toBe(301);
    expect(redirect.headers.get("location")).toBe(`${origin}/fr/docs/rbac`);
    expect((await request("/en/docs/quickstart")).status).toBe(200);
    expect((await request("/en/docs/nonexistent-article")).status).toBe(404);
  });

  it("serves discovery documents without a locale prefix", async () => {
    for (const path of [
      "/.well-known/openid-configuration",
      "/.well-known/oauth-authorization-server",
      "/.well-known/oauth-authorization-server/api/auth",
    ]) {
      const response = await request(path);
      expect(response.status).toBe(200);
      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      expect(await response.json()).toHaveProperty("issuer");
    }
  });
});
