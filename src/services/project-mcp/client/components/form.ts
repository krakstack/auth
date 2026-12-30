import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ProjectScope } from "@/services/admin/client/schema";
import { field, submit, toggle, Status, failed, loading } from "@/components/fields";
import { choice } from "@/components/choice";
import { m } from "@/paraglide/messages";
import { ProjectMcpSettings as Settings } from "../../schema";
import { ConfigureProjectMcp, GetProjectMcp } from "..";

const Message = UiSchema.TaggedEnum({
  Url: { url: Schema.String },
  Toggle: {},
  Access: { write: Schema.Boolean },
  Save: {},
  Saved: {},
  Failed: {},
});
export const ProjectMcpSettings = Html.component({
  name: "ProjectMcpSettings",
  props: ProjectScope,
  model: Schema.Struct({
    url: Schema.optional(Schema.String),
    write: Schema.optional(Schema.Boolean),
    enabled: Schema.optional(Schema.Boolean),
    status: Status,
  }),
  message: Message,
  restore: false,
  queries: {
    config: {
      query: GetProjectMcp,
      args: ({ props }) => props,
      restore: false,
      dropPrevious: true,
    },
  },
}).make({
  init: () => ({ status: "idle" }),
  update: {
    Url: ($, { url }) => $.evolve({ url, status: "idle" }),
    Toggle: ($) =>
      $.evolve({
        enabled: !($.model.enabled ?? AsyncResult.getOrElse($.queries.config, () => null)?.enabled),
        status: "idle",
      }),
    Access: ($, { write }) => $.evolve({ write, status: "idle" }),
    Save: ($) => {
      const config = AsyncResult.getOrElse($.queries.config, () => null);
      const write = $.model.write ?? (!config || config.scopes.includes("mcp:write"));
      const payload = {
        url: $.model.url ?? config?.url,
        enabled: $.model.enabled ?? config?.enabled ?? false,
        dynamicClientRegistration: true,
        scopes: write ? ["mcp:read", "mcp:write"] : ["mcp:read"],
      };
      if (!Schema.is(Settings)(payload)) return $.evolve({ status: "failed" });
      return $.evolve({ status: "saving" }).run(
        ConfigureProjectMcp.make({ ...$.props, payload }).pipe(
          Command.match({ onSuccess: () => Message.Saved(), onFailure: () => Message.Failed() }),
        ),
      );
    },
    Saved: () => ({ status: "saved" }),
    Failed: ($) => $.evolve({ status: "failed" }),
  },
  view: (h, model) => {
    const result = h.queries.config;
    if (AsyncResult.isFailure(result)) return failed(h, m.project_mcp_load_error());
    if (AsyncResult.isInitial(result)) return loading(h);
    const config = result.value;
    const write = model.write ?? (!config || config.scopes.includes("mcp:write"));
    return h.form.on("submit", Message.Save()).children(
      h.fieldset
        .disabled(model.status === "saving")
        .class("grid gap-4 max-w-3xl pt-4")
        .children(
          h.div
            .class("grid gap-3 -mb-1")
            .children(
              h.h3.class("font-medium").children(m.project_mcp_title()),
              h.p.class("text-sm text-muted-foreground").children(m.project_mcp_description()),
            ),
          field(h, m.project_mcp_url(), model.url ?? config?.url ?? "", (url) =>
            Message.Url({ url }),
          ),
          h.p.class("text-sm text-muted-foreground").children(m.project_mcp_domain_help()),
          toggle(
            h,
            m.project_mcp_enabled(),
            model.enabled ?? config?.enabled ?? false,
            Message.Toggle(),
          ),
          h.div.class("grid gap-3").children(
            choice(
              h,
              m.project_mcp_access(),
              write ? "write" : "read",
              [
                { label: m.project_mcp_access_read(), value: "read" },
                { label: m.project_mcp_access_read_write(), value: "write" },
              ],
              (value) => Message.Access({ write: value === "write" }),
            ),
            h.p
              .class("text-sm leading-normal text-muted-foreground")
              .children(m.project_mcp_access_help()),
          ),
          h.p.class("text-sm text-muted-foreground").children(m.project_mcp_disable_help()),
          submit(h, m.project_mcp_save(), model.status),
        ),
    );
  },
});
