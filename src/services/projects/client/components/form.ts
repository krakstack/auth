import { Redacted, Schema, Struct } from "effect";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { FileInput } from "@krak-stack/registry/file-input/html";
import { Scope } from "@/services/admin/client/schema";
import { assetPath, assetUrl } from "@/lib/assets";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { field, Status, submit, toggle } from "@/components/fields";
import { Project, CreateProjectPayload } from "../../schema";
import { SaveProject, Image } from "..";
const Message = UiSchema.TaggedEnum({
  Name: { value: Schema.String },
  Css: { value: Schema.String },
  Logo: { file: Schema.optional(Image) },
  Toggle: { key: Schema.Literals(["emailPassword", "emailOtp", "google"]) },
  Save: {},
  Saved: {},
  Failed: {},
});
const Events = UiSchema.TaggedEnum({ Submit: {} });
export const ProjectForm = Html.component({
  name: "ProjectForm",
  props: Schema.Struct({ ...Scope.fields, project: Schema.optional(Project) }),
  message: Message,
  events: Events,
  restore: false,
  model: Schema.Struct({
    name: Schema.String,
    css: Schema.String,
    file: Schema.optional(Image),
    removed: Schema.Boolean,
    methods: Schema.Struct({
      emailPassword: Schema.Boolean,
      emailOtp: Schema.Boolean,
      google: Schema.Boolean,
    }),
    status: Status,
  }),
}).make({
  init: ({ props: { project } }) => ({
    name: project?.name ?? "",
    css: project?.data.branding?.themeCss ?? "",
    removed: false,
    methods: {
      emailPassword: project?.data.authOptions?.emailPassword ?? true,
      emailOtp: project?.data.authOptions?.emailOtp ?? true,
      google: project?.data.authOptions?.google ?? true,
    },
    status: "idle",
  }),
  update: {
    Name: ($, { value }) => $.evolve({ name: value, status: "idle" }),
    Css: ($, { value }) => $.evolve({ css: value, status: "idle" }),
    Logo: ($, { file }) => $.evolve({ file, removed: !file, status: "idle" }),
    Toggle: ($, { key }) =>
      $.evolve({ methods: { ...$.model.methods, [key]: !$.model.methods[key] }, status: "idle" }),
    Save: ($) => {
      const { name, css, methods, file, removed } = $.model;
      const payload = {
        name: name.trim(),
        logo: removed ? null : assetPath($.props.project?.logo),
        data: { branding: { themeCss: css.trim() || undefined }, authOptions: methods },
      };
      if (!Schema.is(CreateProjectPayload)(payload)) return $.evolve({ status: "failed" });
      return $.evolve({ status: "saving" }).run(
        SaveProject.make({ payload, id: $.props.project?.id, file }).pipe(
          Command.match({ onFailure: () => Message.Failed(), onSuccess: () => Message.Saved() }),
        ),
      );
    },
    Saved: ($) =>
      $.evolve({
        name: $.model.name.trim(),
        css: $.model.css.trim(),
        file: undefined,
        removed: false,
        status: "saved",
      }).emit(Events.Submit()),
    Failed: ($) => $.evolve({ status: "failed" }),
  },
  view: (h, model) =>
    h.form.on("submit", Message.Save()).children(
      h.fieldset
        .disabled(model.status === "saving")
        .class("grid gap-4 max-w-3xl")
        .children(
          field(h, m.admin_field_display_name(), model.name, (value) => Message.Name({ value })),
          h.div.class("grid gap-3 text-sm").children(
            h.span.class("font-medium leading-snug").children(m.oauth_client_logo_url()),
            FileInput(h, {
              props: {
                id: h.id("logo"),
                name: "logo",
                title: m.oauth_client_logo_url(),
                classes: {
                  root: "grid min-w-0 gap-3 [&_.border-dashed]:py-6 [&_.border-dashed]:bg-muted/30",
                },
                accept: "image/*",
                canClear: true,
                locale: getLocale(),
                file: model.file ? Redacted.value(model.file) : undefined,
                image: {
                  alt: "",
                  width: 140,
                  height: 40,
                  src: model.removed ? undefined : assetUrl(h.props.project?.logo) || undefined,
                },
              },
              onEmit: (event) =>
                event._tag === "Change"
                  ? Message.Logo({ file: event.file })
                  : event._tag === "Clear"
                    ? Message.Logo({})
                    : undefined,
            }),
            h.p.class("text-muted-foreground leading-normal").children(m.project_logo_size()),
          ),
          h.div.class("grid gap-3 text-sm [&_textarea]:min-h-16").children(
            field(h, m.oauth_client_theme_css(), model.css, (value) => Message.Css({ value }), {
              multiline: true,
            }),
            h.p.class("text-muted-foreground").children(m.oauth_client_theme_css_description()),
          ),
          h.div
            .class("grid gap-3 rounded-lg border p-4 md:grid-cols-3")
            .children(
              toggle(
                h,
                m.oauth_client_auth_email_password(),
                model.methods.emailPassword,
                Message.Toggle({ key: "emailPassword" }),
              ),
              toggle(
                h,
                m.oauth_client_auth_email_otp(),
                model.methods.emailOtp,
                Message.Toggle({ key: "emailOtp" }),
              ),
              toggle(
                h,
                m.oauth_client_auth_google(),
                model.methods.google,
                Message.Toggle({ key: "google" }),
              ),
            ),
          submit(
            h,
            m.form_submit(),
            model.status,
            !model.name.trim() ||
              (!!h.props.project &&
                !model.file &&
                !model.removed &&
                model.name === h.props.project.name &&
                model.css === (h.props.project.data.branding?.themeCss ?? "") &&
                Struct.keys(model.methods).every(
                  (key) =>
                    model.methods[key] === (h.props.project?.data.authOptions?.[key] ?? true),
                )),
          ),
        ),
    ),
});
