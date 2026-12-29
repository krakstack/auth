import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";
import { adminBrowserLayer } from "@/browser-layer";
import { ProjectMcpSettings } from "@/services/project-mcp/client/components/form";
import "../../src/styles.css";
Effect.runFork(
  BrowserHost.mount(
    ProjectMcpSettings,
    { projectId: "test-project", scopeKey: "fixture" },
    document.getElementById("root")!,
  ).pipe(
    Layer.provide(adminBrowserLayer(location.origin)),
    Layer.launch,
    Effect.tapCause(Effect.logError),
  ),
);
