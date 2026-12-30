import { expect, it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { adminTestLayer } from "@/testing/admin";
import { ProjectMcpSettings as Settings, type ProjectMcp } from "../../schema";
import { ProjectMcpSettings } from "./form";

it.effect("upgrades read-only MCP access, rolls back rejected saves and persists disabling", () => {
  const projectId = "test-project";
  const url = "https://learning.example.test/api/mcp";
  let stored: ProjectMcp = {
    projectId,
    url,
    enabled: true,
    dynamicClientRegistration: true,
    scopes: ["mcp:read"],
  };
  let reject = false;
  const layer = adminTestLayer(async (request) => {
    expect(new URL(request.url).pathname).toBe(`/api/auth/admin/projects/${projectId}/mcp`);
    if (request.method !== "GET") {
      const payload = Schema.decodeUnknownSync(Settings)(await request.json());
      if (reject) return Response.json({ _tag: "BadRequest" }, { status: 400 });
      stored = { projectId, ...payload };
    }
    return Response.json(stored);
  });
  const mount = () => HtmlPlay.make(ProjectMcpSettings, { projectId, scopeKey: "admin" });
  const endpoint = HtmlLocator.role("textbox", { name: "MCP endpoint URL" });
  const access = HtmlLocator.role("combobox", { name: "Access" });
  const enabled = HtmlLocator.role("checkbox", { name: "Enable MCP OAuth" });
  const save = HtmlLocator.role("button", { name: "Save MCP settings" });
  return Effect.gen(function* () {
    const play = yield* mount();
    yield* play.expect(access).toHaveText(/Read only/);
    yield* play.click(access);
    yield* play.click(HtmlLocator.role("option", { name: "Read and write" }));
    yield* play.click(save);
    yield* play.expect(HtmlLocator.role("status")).toExist();
    expect(stored).toEqual({
      projectId,
      url,
      enabled: true,
      dynamicClientRegistration: true,
      scopes: ["mcp:read", "mcp:write"],
    });
    const reloaded = yield* mount();
    yield* reloaded.expect(access).toHaveText(/Read and write/);
    yield* reloaded.expect(enabled).toBeChecked();
    reject = true;
    yield* reloaded.type(endpoint, "https://other.example.test/api/mcp");
    yield* reloaded.click(save);
    yield* reloaded.expect(HtmlLocator.role("alert")).toExist();
    reject = false;
    const recovered = yield* mount();
    yield* recovered.expect(endpoint).toHaveValue(url);
    yield* recovered.click(enabled);
    yield* recovered.click(save);
    yield* recovered.expect(HtmlLocator.role("status")).toExist();
    expect(stored.enabled).toBe(false);
    yield* (yield* mount()).expect(enabled).toBeChecked(false);
  }).pipe(Effect.scoped, Effect.provide(layer));
});
