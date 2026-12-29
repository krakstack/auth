import { Effect, Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { BrowserHost, Html } from "effect/ui/html";
import { adminBrowserLayer } from "@/browser-layer";
import { ListProjects } from "@/services/projects/client";
import { ProjectEmailEditor } from "@/services/projects/client/components/email";
import { ProjectForm } from "@/services/projects/client/components/form";
import { setLocale } from "@/paraglide/runtime";
import "../../src/styles.css";
const params = new URLSearchParams(location.search);
await setLocale(params.get("locale") === "fr" ? "fr" : "en", { reload: false });
const scopeKey = "fixture";
const Editor = Html.component({
  name: "EditorFixture",
  model: Schema.Null,
  message: Schema.Never,
  queries: { projects: { query: ListProjects, args: () => ({ scopeKey }) } },
}).make({
  init: () => null,
  update: () => null,
  view: (h) => {
    const project = AsyncResult.getOrElse(h.queries.projects, () => [])[0];
    return h.div.children(
      h.a.attr("role", "button").attr("href", "./left.html").children("Leave editor"),
      project &&
        params.get("settings") === "full" &&
        ProjectForm(h, { props: { scopeKey, project } }),
      project && ProjectEmailEditor(h, { props: { scopeKey, project } }),
    );
  },
});
Effect.runFork(
  BrowserHost.mount(Editor, {}, document.getElementById("root")!).pipe(
    Layer.provide(adminBrowserLayer(location.origin)),
    Layer.launch,
    Effect.tapCause(Effect.logError),
  ),
);
