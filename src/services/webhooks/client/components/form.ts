import { Redacted, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { CopyButton } from "@krak-stack/registry/copy-button/html";
import { ProjectScope } from "@/services/admin/client/schema";
import { field, failed, loading, Status, submit } from "@/components/fields";
import { Button } from "@/components/effectcn/button";
import { m } from "@/paraglide/messages";
import { ConfigureProjectWebhook as Payload } from "../../schema";
import { GetProjectWebhook, ConfigureProjectWebhook } from "..";

const Message = UiSchema.TaggedEnum({
  Change: { url: Schema.String },
  Reveal: {},
  Save: { url: Schema.String },
  Saved: {},
  Failed: {},
});
export const WebhookForm = Html.component({
  name: "WebhookForm",
  props: ProjectScope,
  message: Message,
  restore: false,
  model: Schema.Struct({
    url: Schema.optional(Schema.String),
    status: Status,
    reveal: Schema.Boolean,
  }),
  queries: {
    endpoint: {
      query: GetProjectWebhook,
      args: ({ props }) => props,
      restore: false,
      dropPrevious: true,
    },
  },
}).make({
  init: () => ({ status: "idle", reveal: false }),
  update: {
    Change: ($, { url }) => $.evolve({ url, status: "idle" }),
    Reveal: ($) => $.evolve({ reveal: !$.model.reveal }),
    Save: ($, { url }) =>
      Schema.is(Payload)({ url })
        ? $.evolve({ status: "saving" }).run(
            ConfigureProjectWebhook.make({ ...$.props, payload: { url } }).pipe(
              Command.match({
                onSuccess: () => Message.Saved(),
                onFailure: () => Message.Failed(),
              }),
            ),
          )
        : $.evolve({ status: "failed" }),
    Saved: () => ({ status: "saved", reveal: false }),
    Failed: ($) => $.evolve({ status: "failed" }),
  },
  view: (h, model) => {
    const result = h.queries.endpoint;
    if (AsyncResult.isInitial(result)) return loading(h);
    if (AsyncResult.isFailure(result)) return failed(h, m.project_webhook_error());
    const endpoint = result.value;
    const url = model.url ?? endpoint?.url ?? "";
    return h.form
      .class("max-w-3xl grid gap-3 pt-4 [&>label]:gap-2 [&_button[type=submit]]:w-full")
      .on("submit", Message.Save({ url }))
      .children(
        h.h3.class("font-medium").children(m.project_webhook_title()),
        h.p.class("text-sm text-muted-foreground").children(m.project_webhook_description()),
        field(h, m.project_webhook_url(), url, (url) => Message.Change({ url }), {
          placeholder: "https://app.example.com/api/webhooks/auth",
          disabled: model.status === "saving",
        }),
        url && !Schema.is(Payload)({ url }) && h.small.children(m.project_webhook_url_invalid()),
        endpoint &&
          h.div.class("grid gap-2").children(
            h.strong.children(m.project_webhook_secret()),
            h.small.children(m.project_webhook_secret_help()),
            h.div.class("flex gap-2").children(
              h.input
                .attr("type", model.reveal ? "text" : "password")
                .attr("readonly", "")
                .attr("aria-label", m.project_webhook_secret())
                .value(endpoint.secret),
              Button(h, {
                variant: "outline",
                props: { type: "button" },
                onPress: Message.Reveal(),
              }).children(
                model.reveal ? m.project_webhook_secret_hide() : m.project_webhook_secret_show(),
              ),
              CopyButton(h, {
                props: {
                  value: Redacted.make(endpoint.secret),
                  valueDescription: m.project_webhook_secret(),
                },
              }),
            ),
          ),
        submit(
          h,
          m.form_submit(),
          model.status,
          url === (endpoint?.url ?? "") || !Schema.is(Payload)({ url }),
        ),
      );
  },
});
