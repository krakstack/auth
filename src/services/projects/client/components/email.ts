import { Effect, Schema, Struct } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Form } from "effect/ui/kit";
import { UnsavedChangesGuard } from "@krak-stack/registry/unsaved-changes-guard/html";
import { Scope } from "@/api-client";
import { Button } from "@/components/effectcn/button";
import { inputVariants } from "@/components/effectcn/input";
import { choice } from "@/components/choice";
import { field } from "@/components/fields";
import { m } from "@/paraglide/messages";

import {
  AuthEmailDraftSettings,
  AuthEmailSettings,
  AuthEmailKind,
  type AuthEmailAppearance,
  type AuthEmailContent,
} from "@/services/auth-emails/schema";
import { defaultAuthEmailContent } from "@/services/auth-emails/content";
import { resetEmailLayout } from "@/services/auth-emails/layout";
import { type EmailTextRole } from "@/services/auth-emails/typography";
import { Project } from "../../schema";
import { PreviewProjectEmail, TestProjectEmail, UpdateProjectEmail } from "..";
import { align, color, textStyle } from "./email-style";
import { blocksView } from "./email-blocks";

const Tab = Schema.Literals(["header", "body", "footer"]);
const Locale = Schema.Literals(["en", "fr"]);
const Model = Schema.Struct({
  settings: AuthEmailDraftSettings,
  preview: AuthEmailDraftSettings,
  kind: AuthEmailKind,
  locale: Locale,
  tab: Tab,
  selected: Schema.String,
  menu: Schema.Literals(["add", "section", "closed"]),
  status: Schema.Literals(["idle", "saving", "testing", "saved", "sent", "failed", "testFailed"]),
}).annotate({ identifier: "EmailEditorModel" });
const Message = UiSchema.TaggedEnum({
  Edit: {
    settings: AuthEmailDraftSettings,
    selected: Schema.optional(Schema.String),
    tab: Schema.optional(Tab),
  },
  Confirm: { text: Schema.String, settings: AuthEmailDraftSettings },
  Tab: { tab: Tab },
  Language: { locale: Locale },
  Kind: { kind: AuthEmailKind },
  Menu: { menu: Schema.Literals(["add", "section"]) },
  Select: { selected: Schema.String },
  Save: {},
  Test: {},
  Saved: {},
  Sent: {},
  Failed: {},
  TestFailed: {},
});
const Confirm = Command.make("Email/Confirm", { args: { text: Schema.String } }, ({ text }) =>
  Effect.sync(() => window.confirm(text)),
);
const publishable = Schema.is(AuthEmailSettings);
const previewable = Schema.is(AuthEmailDraftSettings);
const same = Schema.toEquivalence(AuthEmailDraftSettings);
const kinds = () => ({
  "email-verification": m.project_email_verification(),
  "sign-in": m.project_email_sign_in(),
  "forget-password": m.project_email_password_otp(),
  "change-email": m.project_email_change_email(),
  "two-factor": m.project_email_two_factor(),
  "reset-password": m.project_email_password_link(),
});
export const ProjectEmailEditor = Html.component({
  name: "ProjectEmailEditor",
  props: Schema.Struct({ ...Scope.fields, project: Project }),
  model: Model,
  message: Message,
  restore: false,
  queries: {
    preview: {
      query: PreviewProjectEmail,
      args: ({ props, model: { preview: settings, locale, kind } }) => ({
        scopeKey: props.scopeKey,
        id: props.project.id,
        payload: { settings, locale, kind },
      }),
      restore: false,
    },
  },
}).make({
  init: ({ props }) => ({
    settings: props.project.data.email ?? {},
    preview: props.project.data.email ?? {},
    kind: "email-verification",
    locale: "en",
    tab: "body",
    selected: "",
    menu: "closed",
    status: "idle",
  }),
  update: {
    Edit: ($, { settings, selected, tab }) =>
      $.evolve({
        settings,
        preview: previewable(settings) ? settings : $.model.preview,
        tab: tab ?? $.model.tab,
        selected: selected ?? $.model.selected,
        menu: "closed",
        status: "idle",
      }),
    Confirm: ($, { text, settings }) =>
      $.evolve({ menu: "closed" }).run(
        Confirm.make({ text }).pipe(
          Command.map((ok) =>
            ok
              ? Message.Edit({ settings, selected: "" })
              : Message.Select({ selected: $.model.selected }),
          ),
        ),
      ),
    Tab: ($, { tab }) => $.evolve({ tab, selected: "", menu: "closed" }),
    Language: ($, { locale }) => $.evolve({ locale }),
    Kind: ($, { kind }) => $.evolve({ kind }),
    Menu: ($, { menu }) => $.evolve({ menu: $.model.menu === menu ? "closed" : menu }),
    Select: ($, { selected }) => $.evolve({ selected }),
    Save: ($) => {
      const payload = $.model.settings;
      if (!publishable(payload) || $.model.status === "saving") return $.model;
      return $.evolve({ status: "saving" }).run(
        UpdateProjectEmail.make({
          scopeKey: $.props.scopeKey,
          id: $.props.project.id,
          payload,
        }).pipe(
          Command.match({ onSuccess: () => Message.Saved(), onFailure: () => Message.Failed() }),
        ),
      );
    },
    Test: ($) => {
      const { settings, locale, kind } = $.model;
      if (!publishable(settings)) return $.model;
      return $.evolve({ status: "testing" }).run(
        TestProjectEmail.make({
          scopeKey: $.props.scopeKey,
          id: $.props.project.id,
          payload: { settings, locale, kind },
        }).pipe(
          Command.match({ onSuccess: () => Message.Sent(), onFailure: () => Message.TestFailed() }),
        ),
      );
    },
    Saved: ($) => $.evolve({ status: "saved" }),
    Failed: ($) => $.evolve({ status: "failed" }),
    Sent: ($) => $.evolve({ status: "sent" }),
    TestFailed: ($) => $.evolve({ status: "testFailed" }),
  },
  view: (h, model) => {
    const { settings, locale, kind, status, tab, selected, menu } = model;
    const project = h.props.project;
    const saved = project.data.email ?? {};
    const dirty = !same(saved, settings) && status !== "saved";
    const busy = status === "saving" || status === "testing";
    const valid = publishable(settings);
    const draft = settings.templates?.[kind]?.[locale] ?? {};
    const defaults = defaultAuthEmailContent({ kind, locale, appName: project.name });
    const appearance = settings.appearance ?? {};
    const edit = (settings: AuthEmailSettings, selected?: string, tab?: typeof Tab.Type) =>
      Message.Edit({ settings, selected, tab });
    const changeAppearance = (patch: AuthEmailAppearance) =>
      edit({ ...settings, appearance: { ...appearance, ...patch } });
    const content = (key: keyof AuthEmailContent, label: string) =>
      field(
        h,
        label,
        draft[key] ?? "",
        (value) =>
          edit({
            ...settings,
            templates: {
              ...settings.templates,
              [kind]: {
                ...settings.templates?.[kind],
                [locale]: value ? { ...draft, [key]: value } : Struct.omit(draft, [key]),
              },
            },
          }),
        { placeholder: defaults[key], multiline: key === "body" || key === "footer" },
      );
    const action = (label: string, onPress: typeof Message.Type, disabled = false) =>
      Button(h, { variant: "outline", props: { type: "button", disabled }, onPress }).children(
        label,
      );
    const group = (role: EmailTextRole, label: string, key?: keyof AuthEmailContent) => {
      const style = settings.typography?.[role];
      const visibility =
        role === "projectName" ? "showProjectName" : role === "help" ? "showFooting" : undefined;
      const shown = !visibility || appearance[visibility] !== false;
      const description =
        role === "projectName"
          ? m.project_email_brand_line_help({ name: project.name })
          : m.project_email_help_style_scope();
      const patch = (value: NonNullable<typeof style>) =>
        edit({
          ...settings,
          typography: {
            ...settings.typography,
            [role]:
              value.color === "" ? Struct.omit(style ?? {}, ["color"]) : { ...style, ...value },
          },
        });
      return h.div
        .key(role)
        .class("relative rounded border p-3")
        .children(
          visibility &&
            h.button
              .attrs({
                type: "button",
                role: "switch",
                "aria-label": label,
                "aria-checked": shown ? "true" : "false",
                "aria-describedby": h.id(role),
              })
              .class("absolute top-3 right-3 rounded-full bg-muted w-9 h-5 aria-checked:bg-primary")
              .on("click", changeAppearance({ [visibility]: !shown }))
              .children(
                h.span.class(`block size-4 bg-white rounded-full ${shown ? "ml-4" : "ml-1"}`),
              ),
          visibility && h.span.id(h.id(role)).class("sr-only").children(description),
          h.details.attr("aria-label", label).children(
            h.summary.class("cursor-pointer text-sm font-medium").children(label),
            h.div.class("grid gap-3 mt-3 min-w-0").children(
              key && content(key, label),
              visibility && h.small.children(description),
              role === "button" && appearanceColor("primary"),
              role === "code" && appearanceColor("muted"),
              textStyle(
                h,
                settings,
                role,
                style,
                patch,
                edit({ ...settings, typography: { ...settings.typography, [role]: {} } }),
                align(
                  h,
                  style?.alignment ?? appearance.alignment ?? "left",
                  (alignment) => patch({ alignment }),
                  undefined,
                  role + "-align",
                ),
              ),
            ),
          ),
        );
    };
    const colors = {
      background: m.project_email_background(),
      muted: m.project_email_muted(),
      primary: m.project_email_primary(),
      card: m.project_email_card(),
      border: m.project_email_border(),
    };
    const appearanceColor = (key: keyof typeof colors) =>
      color(h, colors[key], appearance[key] ?? "", (value) =>
        edit({
          ...settings,
          appearance: value ? { ...appearance, [key]: value } : Struct.omit(appearance, [key]),
        }),
      );
    const card = h.details
      .attr("aria-label", m.project_email_card_appearance())
      .class("rounded border p-3")
      .children(
        h.summary.children(m.project_email_card_appearance()),
        appearanceColor("card"),
        appearanceColor("border"),
      );
    const numbers = {
      logoWidth: m.project_email_logo_width(),
      logoSpacingTop: m.project_email_logo_spacing_top(),
      logoSpacingBottom: m.project_email_logo_spacing_bottom(),
      padding: m.project_email_padding(),
      radius: m.project_email_radius(),
    };
    const details = h.details
      .attr("aria-label", m.project_email_email_details())
      .class("rounded border p-3")
      .children(
        h.summary.class("cursor-pointer font-medium").children(m.project_email_email_details()),
        h.div.class("grid gap-3 pt-4").children(
          content("subject", m.project_email_subject()),
          content("preview", m.project_email_preheader()),
          appearanceColor("background"),
          choice(
            h,
            m.project_email_logo_placement(),
            appearance.logoPlacement ?? "card",
            (["header", "card", "footer", "hidden"] as const).map((value) => ({
              value,
              label: m[`project_email_placement_${value}`](),
            })),
            (logoPlacement) => changeAppearance({ logoPlacement }),
          ),
          h.details.attr("aria-label", m.project_email_logo_style()).children(
            h.summary.children(m.project_email_logo_style()),
            align(
              h,
              appearance.logoAlignment ?? appearance.alignment ?? "left",
              (logoAlignment) => changeAppearance({ logoAlignment }),
              m.project_email_logo_alignment(),
            ),
            (
              ["logoWidth", "logoSpacingTop", "logoSpacingBottom", "padding", "radius"] as const
            ).map((key) =>
              h.label.class("grid text-sm").children(
                numbers[key],
                h.input
                  .attr("type", "number")
                  .class(inputVariants())
                  .value(String(appearance[key] ?? ""))
                  .on("input", ({ value }) =>
                    edit({
                      ...settings,
                      appearance: value
                        ? { ...appearance, [key]: Number(value) }
                        : Struct.omit(appearance, [key]),
                    }),
                  ),
              ),
            ),
          ),
        ),
      );
    const preview = AsyncResult.getOrElse(h.queries.preview, () => undefined);
    const tabLabel = m[`project_email_section_${tab}`]();
    return h.section
      .id("email")
      .class("grid gap-4 min-w-0")
      .children(
        UnsavedChangesGuard(h, { props: { dirty, protectBeforeUnload: true } }),
        h.h2.class("text-lg font-semibold").children(m.project_email_title()),
        h.p.class("text-sm text-muted-foreground").children(m.project_email_description()),
        Form(h, {
          onEmit: () => Message.Save(),
          view: (form) =>
            form.root(h.form.class("grid gap-5 min-w-0")).children(
              h.div
                .class("flex items-center gap-2 flex-wrap")
                .children(
                  Button(h, {
                    props: { type: "submit", disabled: !valid || !dirty || busy },
                    loading: status === "saving",
                  }).children(m.project_email_save()),
                  action(m.project_email_test(), Message.Test(), !valid || busy),
                  action(
                    m.project_email_discard(),
                    Message.Confirm({ text: m.project_email_confirm_discard(), settings: saved }),
                    !dirty || busy,
                  ),
                  action(
                    m.project_email_restore_layout(),
                    Message.Confirm({
                      text: m.project_email_confirm_layout_reset(),
                      settings: resetEmailLayout(settings),
                    }),
                    busy || (!settings.appearance && !settings.layout && !settings.typography),
                  ),
                  !valid && h.p.attr("role", "alert").children(m.project_email_invalid()),
                  status === "saved" &&
                    h.p.attr("role", "status").children(m.project_email_saved()),
                  status === "sent" &&
                    h.p.attr("role", "status").children(m.project_email_test_sent()),
                  status === "failed" &&
                    h.p.attr("role", "alert").children(m.project_email_error()),
                  status === "testFailed" &&
                    h.p.attr("role", "alert").children(m.project_email_test_error()),
                ),
              h.div.class("grid min-w-0 gap-5 lg:grid-cols-2").children(
                h.fieldset
                  .disabled(busy)
                  .class("min-w-0 grid gap-3 content-start")
                  .children(
                    h.div.class("grid gap-2 sm:grid-cols-2").children(
                      choice(
                        h,
                        m.project_email_kind(),
                        kind,
                        AuthEmailKind.literals.map((value) => ({ value, label: kinds()[value] })),
                        (kind) => Message.Kind({ kind }),
                      ),
                      choice(
                        h,
                        m.project_email_language(),
                        locale,
                        [
                          { value: "en", label: m.project_email_english() },
                          { value: "fr", label: m.project_email_french() },
                        ],
                        (locale) => Message.Language({ locale }),
                      ),
                    ),
                    details,
                    h.div
                      .attr("role", "tablist")
                      .class("flex gap-1")
                      .children(
                        Tab.literals.map((value) =>
                          Button(h, {
                            props: { type: "button" },
                            variant: value === tab ? "secondary" : "ghost",
                            onPress: Message.Tab({ tab: value }),
                          })
                            .attr("role", "tab")
                            .attr("aria-selected", tab === value ? "true" : "false")
                            .children(m[`project_email_section_${value}`]()),
                        ),
                      ),
                    h.section
                      .key(tab)
                      .attr("aria-label", tabLabel)
                      .class("grid min-w-0 gap-3")
                      .children(
                        tab === "body"
                          ? [
                              card,
                              group("heading", m.project_email_heading(), "title"),
                              group("body", m.project_email_message(), "body"),
                              kind === "reset-password"
                                ? group("button", m.project_email_action(), "action")
                                : group("code", m.project_email_role_code()),
                              group("help", m.project_email_help_text(), "footer"),
                              group("projectName", m.project_email_role_name()),
                            ]
                          : blocksView(
                              h,
                              tab,
                              settings,
                              locale,
                              selected,
                              menu,
                              (menu) => Message.Menu({ menu }),
                              (selected) => Message.Select({ selected }),
                              edit,
                              Message.Confirm({
                                text: m.project_email_confirm_clear(),
                                settings: {
                                  ...settings,
                                  layout: {
                                    ...settings.layout,
                                    [tab]: { ...settings.layout?.[tab], blocks: [] },
                                  },
                                },
                              }),
                            ),
                      ),
                  ),
                h.aside
                  .class("grid gap-3 min-w-0 content-start lg:sticky lg:top-5 self-start")
                  .children(
                    !previewable(settings) &&
                      h.p.attr("role", "status").children(m.project_email_preview_invalid()),
                    AsyncResult.isFailure(h.queries.preview) &&
                      h.p.attr("role", "alert").children(m.project_email_preview_error()),
                    preview
                      ? [
                          h.strong.children(preview.subject),
                          h.iframe
                            .attrs({
                              title: m.project_email_preview(),
                              sandbox: "",
                              srcdoc: preview.html,
                            })
                            .class("h-[640px] w-full rounded border bg-white"),
                          h.details.children(
                            h.summary.children(m.project_email_plain_text()),
                            h.pre.class("whitespace-pre-wrap break-words").children(preview.text),
                          ),
                        ]
                      : h.p.children(m.project_email_preview_loading()),
                  ),
              ),
            ),
        }),
      );
  },
});
