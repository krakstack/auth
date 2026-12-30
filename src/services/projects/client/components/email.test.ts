import { expect, it } from "@effect/vitest";
import { Effect, Layer, Schema } from "effect";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";
import { afterEach, beforeEach, describe, vi } from "vitest";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime";
import { m } from "@/paraglide/messages";
import { adminTestLayer } from "@/testing/admin";
import { renderAuthEmail } from "@/services/auth-emails/render";
import {
  AuthEmailPreviewPayload,
  AuthEmailSettings,
  AuthEmailTestPayload,
} from "@/services/auth-emails/schema";
import type { Project } from "../../schema";
import { ProjectEmailEditor } from "./email";

const originalLocale = getLocale;
afterEach(() => {
  overwriteGetLocale(originalLocale);
  vi.unstubAllGlobals();
});

const button = (name: string) => HtmlLocator.role("button", { name });
const field = (name: string) => HtmlLocator.role("textbox", { name });
const combo = (name: string) => HtmlLocator.role("combobox", { name });
const section = (label: string) => Locator.inside(Locator.attr("aria-label", label));

function editor(initial: AuthEmailSettings = {}) {
  const api = {
    stored: initial,
    saves: [] as AuthEmailSettings[],
    samples: [] as AuthEmailPreviewPayload[],
    failSave: false,
    failSample: false,
    onSave: undefined as (() => void) | undefined,
  };
  const project = (): Project => ({
    id: "test-project",
    name: "Regression project",
    logo: null,
    data: { email: api.stored, authOptions: { emailOtp: true } },
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
  const layer = Layer.unwrap(
    Effect.gen(function* () {
      const runPreview = Effect.runPromiseWith(yield* Effect.context<never>());
      return adminTestLayer(async (request) => {
        const path = new URL(request.url).pathname;
        const email = `/api/auth/admin/projects/${project().id}/email`;
        const body = await request.json();
        const failure = () => Response.json({ _tag: "InternalServerError" }, { status: 500 });
        if (path === email && request.method === "PATCH") {
          const settings = Schema.decodeUnknownSync(AuthEmailSettings)(body);
          api.saves.push(settings);
          api.onSave?.();
          if (api.failSave) return failure();
          api.stored = settings;
          return Response.json(project());
        }
        if (path === `${email}/test` && request.method === "POST") {
          api.samples.push(Schema.decodeUnknownSync(AuthEmailTestPayload)(body));
          return api.failSample ? failure() : new Response();
        }
        if (path !== `${email}/preview` || request.method !== "POST") throw new Error(path);
        const { kind, settings, locale } = Schema.decodeUnknownSync(AuthEmailPreviewPayload)(body);
        return Response.json(
          await runPreview(
            renderAuthEmail({
              appName: project().name,
              locale,
              settings,
              action:
                kind === "reset-password"
                  ? { kind, url: "https://example.invalid/reset" }
                  : { kind, otp: "000000" },
            }),
          ),
        );
      });
    }),
  );
  const mount = Effect.fn(function* () {
    const play = yield* HtmlPlay.make(ProjectEmailEditor, {
      project: project(),
      scopeKey: "admin",
    });
    const pick = Effect.fn(function* (trigger: Locator.Locator, name: string) {
      yield* play.click(trigger);
      yield* play.click(HtmlLocator.role("option", { name }));
    });
    const add = Effect.fn(function* (name: string) {
      yield* play.click(button(m.project_email_add_block()));
      yield* play.click(HtmlLocator.role("menuitem", { name }));
    });
    const save = button(m.project_email_save());
    return {
      play,
      pick,
      add,
      save,
      refresh: () => play.root.setProps({ project: project(), scopeKey: "admin" }),
      // TestHost leaves native <summary> toggling to the browser.
      expand: (label: string, open = true) => {
        const node = play.root.get(
          Locator.and(Locator.tag("details"), Locator.attr("aria-label", label)),
        );
        if (node._tag !== "Element") throw new Error(label);
        if (open) node.attrs.open = "";
        else delete node.attrs.open;
      },
      tab: (name: string) => play.click(HtmlLocator.role("tab", { name })),
      language: (name: string) => pick(combo(m.project_email_language()), name),
      preview: (pattern: RegExp) =>
        play.expect(Locator.tag("iframe")).toHaveAttribute("srcdoc", pattern),
    };
  });
  return { api, layer, mount };
}

it.effect("inherits legacy typography and resets the heading independently", () => {
  const { api, layer, mount } = editor({ typography: { font: "mono", body: { size: 18 } } });
  return Effect.gen(function* () {
    const { play, pick, save, preview, expand } = yield* mount();
    const heading = section("Heading");
    expand("Heading");
    yield* play.expect(save).toBeDisabled();
    yield* play.expect(heading(combo("Font"))).toHaveText(/Monospace/);
    yield* pick(heading(combo("Font")), "Poppins");
    yield* pick(heading(combo("Font size")), "36 px");
    yield* pick(heading(combo("Alignment")), "Right");
    yield* play.type(field("Heading"), "Custom heading");
    yield* preview(/Custom heading/);
    yield* play.click(save);
    yield* play.expect(save).toBeDisabled();
    expect(api.stored.typography).toMatchObject({
      font: "mono",
      heading: { font: "poppins", size: 36, alignment: "right" },
    });
    yield* play.click(heading(button("Reset text style")));
    yield* play.expect(heading(combo("Font size"))).toHaveText(/32 px/);
    yield* play.expect(heading(combo("Font"))).toHaveText(/Monospace/);
    yield* play.type(field("Heading"), "");
    yield* play.click(save);
    expect(api.stored.templates?.["email-verification"]?.en).not.toHaveProperty("title");
    expect(api.stored.typography?.body?.size).toBe(18);
    yield* play.click(HtmlLocator.role("tab", { name: "Header" }));
    yield* play.click(button("Add block"));
    yield* play.click(HtmlLocator.role("menuitem", { name: "Text" }));
    yield* play.expect(combo("Font size")).toHaveText(/18 px/);
    yield* pick(combo("Font size"), "12 px");
    yield* play.click(button("Reset text style"));
    yield* play.expect(combo("Font size")).toHaveText(/18 px/);
  }).pipe(Effect.scoped, Effect.provide(layer));
});

it.effect(
  "rejects unsafe links, requires both translations and restores capacity after deletion",
  () => {
    const { api, layer, mount } = editor();
    return Effect.gen(function* () {
      const { play, save, tab, add, language, pick, preview } = yield* mount();
      yield* tab("Header");
      yield* add("Link");
      yield* play.type(field("Link label (EN)"), "Support");
      yield* play.type(field("Link destination (EN)"), "https://example.org/help");
      yield* play.expect(save).toBeDisabled();
      yield* language("French");
      yield* play.expect(field("Link label (FR)")).toHaveValue("");
      yield* play.type(field("Link label (FR)"), "Assistance");
      yield* play.type(field("Link destination (FR)"), "javascript:alert(1)");
      yield* play.expect(field("Link destination (FR)")).toHaveAttribute("aria-invalid", "true");
      yield* play.expect(save).toBeDisabled();
      yield* play.expect(button("Send test to me")).toBeDisabled();
      yield* preview(/^(?![\s\S]*javascript:)/);
      yield* play.type(field("Link destination (FR)"), "mailto:help@example.org");
      yield* preview(/mailto:help@example.org/);
      yield* add("Spacer");
      yield* pick(combo("Spacer size"), "Large");
      for (let i = 0; i < 6; i++) yield* add("Divider");
      yield* play.expect(button("Add block")).toBeDisabled();
      yield* play.click(button("Delete block"));
      yield* play.expect(button("Add block")).toBeEnabled();
      yield* play.click(save);
      const blocks = api.stored.layout?.header?.blocks;
      expect(blocks).toHaveLength(7);
      expect(blocks?.[0]).toMatchObject({
        type: "link",
        translations: {
          en: { label: "Support", url: "https://example.org/help" },
          fr: { label: "Assistance", url: "mailto:help@example.org" },
        },
      });
      expect(blocks?.[1]).toMatchObject({ type: "spacer", size: "large" });
    }).pipe(Effect.scoped, Effect.provide(layer));
  },
);

describe.each(["en", "fr"] as const)("%s email editor", (locale) => {
  beforeEach(() => overwriteGetLocale(() => locale));

  it.effect(
    "keeps subject, preview and heading scoped by language and email type across tabs",
    () => {
      const { api, layer, mount } = editor();
      return Effect.gen(function* () {
        const { play, expand, pick, language, tab, save, preview, refresh } = yield* mount();
        const subject = field(m.project_email_subject());
        const preheader = field(m.project_email_preheader());
        const kind = combo(m.project_email_kind());
        expand(m.project_email_email_details());
        yield* play.type(subject, "Verify your account");
        yield* play.type(preheader, "Verification preview");
        yield* tab(m.project_email_section_header());
        yield* language(m.project_email_french());
        yield* play.expect(subject).toHaveValue("");
        yield* play.type(subject, "Vérification");
        yield* play.type(preheader, "Aperçu");
        yield* pick(kind, m.project_email_sign_in());
        yield* play.expect(preheader).toHaveValue("");
        yield* play.type(subject, "Connexion");
        yield* tab(m.project_email_section_body());
        expand(m.project_email_heading());
        yield* play.type(field(m.project_email_heading()), "Bienvenue");
        yield* preview(/Bienvenue/);
        yield* pick(kind, m.project_email_verification());
        yield* play.expect(subject).toHaveValue("Vérification");
        yield* language(m.project_email_english());
        yield* play.expect(preheader).toHaveValue("Verification preview");
        yield* tab(m.project_email_section_footer());
        const activeTab = HtmlLocator.role("tab", { name: m.project_email_section_footer() });
        const pending: Array<string | undefined> = [];
        api.onSave = () => {
          pending.push(play.root.get(save).attrs?.["data-loading"]);
          pending.push(play.root.get(activeTab).attrs?.["aria-selected"]);
        };
        yield* play.click(save);
        expect(pending).toEqual(["", "true"]);
        yield* play.expect(activeTab).toHaveAttribute("aria-selected", "true");
        yield* play.expect(save).toBeDisabled();
        refresh();
        yield* play.type(subject, "New subject");
        yield* play.expect(save).toBeEnabled();
        yield* play.type(subject, "Verify your account");
        yield* play.expect(save).toBeDisabled();
        expect(api.stored.templates).toMatchObject({
          "email-verification": {
            en: { subject: "Verify your account", preview: "Verification preview" },
            fr: { subject: "Vérification", preview: "Aperçu" },
          },
          "sign-in": { fr: { subject: "Connexion", title: "Bienvenue" } },
        });
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  it.effect(
    "retains local formatting across collapse and reload without overwriting shared colors",
    () => {
      const appearance = { foreground: "#224466", mutedForeground: "#557799" };
      const { api, layer, mount } = editor({ appearance });
      return Effect.gen(function* () {
        const { play, expand, save } = yield* mount();
        const label = m.project_email_heading();
        const heading = section(label);
        const color = heading(field(m.project_email_foreground()));
        const italic = heading(button(m.project_email_italic()));
        yield* play.expect(color).toBeAbsent();
        expand(label);
        yield* play.expect(color).toHaveAttribute("placeholder", appearance.foreground);
        yield* play.type(color, "#123ABC");
        for (const format of [
          m.project_email_bold,
          m.project_email_italic,
          m.project_email_underline,
          m.project_email_strikethrough,
        ]) {
          yield* play.click(heading(button(format())));
        }
        expand(label, false);
        yield* play.expect(italic).toBeAbsent();
        expand(label);
        yield* play.expect(italic).toHaveAttribute("aria-pressed", "true");
        yield* play.click(save);
        expect(api.stored.typography?.heading).toMatchObject({
          bold: false,
          italic: true,
          underline: true,
          strikethrough: true,
          color: "#123ABC",
        });
        const reloaded = yield* mount();
        reloaded.expand(label);
        yield* reloaded.play.expect(color).toHaveValue("#123ABC");
        yield* reloaded.play.click(heading(button(m.project_email_reset_text_style())));
        yield* reloaded.play.expect(italic).toHaveAttribute("aria-pressed", "false");
        yield* reloaded.play.expect(color).toHaveValue("");
        yield* reloaded.play.click(save);
        expect(api.stored.appearance).toEqual(appearance);
        expect(api.stored.typography?.heading).toEqual({});
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  it.effect(
    "keeps hidden brand and footing editable, preserving the security code and outer footer",
    () => {
      const { api, layer, mount } = editor({
        layout: {
          footer: {
            blocks: [{ type: "text", id: "outer", text: { en: "Outer address", fr: "Adresse" } }],
          },
        },
      });
      return Effect.gen(function* () {
        const { play, expand, save, preview } = yield* mount();
        const brand = m.project_email_role_name();
        const footing = m.project_email_help_text();
        const toggle = (name: string) => HtmlLocator.role("switch", { name });
        yield* play.click(toggle(footing));
        expand(footing);
        yield* play.type(field(footing), "Hidden instructions");
        expand(brand);
        yield* play.click(toggle(brand));
        yield* play.click(section(brand)(button(m.project_email_italic())));
        yield* preview(/000000/);
        yield* preview(/Outer address/);
        yield* preview(/^(?![\s\S]*Hidden instructions)/);
        yield* play.click(save);
        expect(api.stored.appearance).toMatchObject({ showFooting: false, showProjectName: false });
        expect(api.stored.typography?.projectName?.italic).toBe(true);
        const reloaded = yield* mount();
        yield* reloaded.play.expect(toggle(brand)).toHaveAttribute("aria-checked", "false");
        yield* reloaded.play.click(toggle(footing));
        yield* reloaded.preview(/Hidden instructions/);
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  it.effect(
    "moves styled bilingual blocks, preserving independent spacing and translations",
    () => {
      const { api, layer, mount } = editor();
      return Effect.gen(function* () {
        const { play, save, language, tab, add, preview } = yield* mount();
        const text = (code: string) => field(`${m.project_email_block_content()} (${code})`);
        const top = HtmlLocator.role("spinbutton", { name: m.project_email_block_spacing_top() });
        const bottom = HtmlLocator.role("spinbutton", {
          name: m.project_email_block_spacing_bottom(),
        });
        yield* tab(m.project_email_section_header());
        yield* add(m.project_email_block_divider());
        yield* add(m.project_email_block_text());
        yield* play.type(text("EN"), "Our address");
        yield* play.type(top, "0");
        yield* play.type(bottom, "24");
        yield* play.type(field(m.project_email_foreground()), "#ABCDEF");
        yield* language(m.project_email_french());
        yield* play.expect(text("FR")).toHaveValue("");
        yield* play.expect(save).toBeDisabled();
        yield* play.type(text("FR"), "Notre adresse");
        yield* play.click(button(m.project_email_move_up()));
        yield* play.expect(button(m.project_email_move_up())).toBeDisabled();
        yield* play.click(button(m.project_email_move_to_footer()));
        yield* play.expect(text("FR")).toHaveValue("Notre adresse");
        yield* preview(/Notre adresse/);
        yield* play.click(save);
        expect(api.stored.layout?.header?.blocks).toMatchObject([{ type: "divider" }]);
        expect(api.stored.layout?.footer?.blocks).toMatchObject([
          {
            type: "text",
            text: { en: "Our address", fr: "Notre adresse" },
            spacingTop: 0,
            spacingBottom: 24,
            style: { color: "#ABCDEF" },
          },
        ]);
        yield* play.type(top, "");
        yield* play.click(save);
        expect(api.stored.layout?.footer?.blocks[0]).not.toHaveProperty("spacingTop");
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  it.effect("guards dirty edits and clears a section only after confirmation", () => {
    const { layer, mount, api } = editor();
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal("window", { confirm });
    return Effect.gen(function* () {
      const { host } = yield* TestHost.TestHost;
      const guarded = () => host.mounts().some(({ mount }) => mount.name === "ProtectBeforeUnload");
      const { play, tab, add } = yield* mount();
      expect(guarded()).toBe(false);
      yield* tab(m.project_email_section_footer());
      yield* add(m.project_email_block_text());
      const text = field(`${m.project_email_block_content()} (EN)`);
      yield* play.type(text, "Unsaved address");
      expect(guarded()).toBe(true);
      const clear = Effect.fn(function* () {
        yield* play.click(button(m.project_email_section_actions()));
        yield* play.click(HtmlLocator.role("menuitem", { name: m.project_email_clear_section() }));
      });
      yield* clear();
      yield* play.expect(text).toHaveValue("Unsaved address");
      yield* clear();
      yield* play.expect(text).toBeAbsent();
      expect(confirm).toHaveBeenCalledWith(m.project_email_confirm_clear());
      expect(api.saves).toHaveLength(0);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect(
    "retains failed saves, confirms discard and resets layout without losing email text",
    () => {
      const templates = { "sign-in": { en: { title: "Welcome" }, fr: { title: "Bienvenue" } } };
      const { api, layer, mount } = editor({ templates, appearance: { background: "#112233" } });
      const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
      vi.stubGlobal("window", { confirm });
      return Effect.gen(function* () {
        const { play, save, expand } = yield* mount();
        const discard = button(m.project_email_discard());
        const background = field(m.project_email_background());
        expand(m.project_email_email_details());
        yield* play.type(background, "#ABCDEF");
        api.failSave = true;
        yield* play.click(save);
        yield* play.expect(HtmlLocator.role("alert")).toHaveText(m.project_email_error());
        yield* play.expect(save).toBeEnabled();
        yield* play.click(discard);
        yield* play.expect(background).toHaveValue("#ABCDEF");
        yield* play.click(discard);
        yield* play.expect(background).toHaveValue("#112233");
        yield* play.expect(save).toBeDisabled();
        yield* play.click(button(m.project_email_restore_layout()));
        yield* play.expect(background).toHaveValue("");
        api.failSave = false;
        yield* play.click(save);
        yield* play.expect(save).toBeDisabled();
        expect(api.stored).toEqual({ templates });
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  it.effect("retains the last valid preview and retries sample delivery without publishing", () => {
    const { api, layer, mount } = editor();
    return Effect.gen(function* () {
      const { play, save, expand, preview } = yield* mount();
      const send = button(m.project_email_test());
      const background = field(m.project_email_background());
      expand(m.project_email_email_details());
      expand(m.project_email_logo_style());
      const width = HtmlLocator.role("spinbutton", { name: m.project_email_logo_width() });
      yield* play.type(width, "180");
      yield* play.type(width, "");
      yield* play.type(
        Locator.attr(
          "aria-label",
          m.project_email_choose_color({ field: m.project_email_background() }),
        ),
        "#abcdef",
      );
      yield* play.expect(background).toHaveValue("#ABCDEF");
      yield* preview(/background-color:rgb\(171,205,239\)/);
      yield* play.type(background, "#12");
      yield* play.expect(save).toBeDisabled();
      yield* play.expect(send).toBeDisabled();
      yield* preview(/background-color:rgb\(171,205,239\)/);
      yield* play.type(background, "");
      yield* preview(/background-color:rgb\(255,255,255\)/);
      yield* play.type(background, "#123456");
      api.failSample = true;
      yield* play.click(send);
      yield* play.expect(HtmlLocator.role("alert")).toHaveText(m.project_email_test_error());
      api.failSample = false;
      yield* play.click(send);
      yield* play.expect(HtmlLocator.role("status")).toHaveText(m.project_email_test_sent());
      yield* play.expect(save).toBeEnabled();
      expect(api.samples).toHaveLength(2);
      expect(api.samples[1]?.settings.appearance?.background).toBe("#123456");
      expect(api.samples[1]?.settings.appearance).not.toHaveProperty("logoWidth");
      expect(api.saves).toHaveLength(0);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });
});
