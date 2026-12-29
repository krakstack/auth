import { Schema, Struct } from "effect";
import type { Html } from "effect/ui/html";
import { Button } from "@/components/effectcn/button";
import { inputVariants } from "@/components/effectcn/input";
import { choice } from "@/components/choice";
import { field } from "@/components/fields";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import {
  AuthEmailGap,
  AuthEmailLinkDestination,
  type AuthEmailBlock,
  type AuthEmailSettings,
} from "@/services/auth-emails/schema";
import { emailDefaultColors } from "@/services/auth-emails/typography";
import { align, textStyle } from "./email-style";

type Position = "header" | "footer";
const create = (type: AuthEmailBlock["type"], id: string): AuthEmailBlock => {
  switch (type) {
    case "text":
      return { type, id, text: { en: "", fr: "" } };
    case "link":
      return { type, id, translations: { en: { label: "", url: "" }, fr: { label: "", url: "" } } };
    case "spacer":
      return { type, id, size: "medium" };
    case "divider":
      return { type, id };
  }
};
export const blocksView = <M>(
  h: Html.H<M>,
  position: Position,
  settings: AuthEmailSettings,
  locale: Locale,
  selected: string,
  menu: "add" | "section" | "closed",
  showMenu: (menu: "add" | "section") => M,
  select: (id: string) => M,
  update: (settings: AuthEmailSettings, selected?: string, position?: Position) => M,
  clear: M,
) => {
  const layout = settings.layout ?? {};
  const other = position === "header" ? "footer" : "header";
  const blocks = layout[position]?.blocks ?? [];
  const target = layout[other]?.blocks ?? [];
  const withBlocks = (next: readonly AuthEmailBlock[]) => ({
    ...layout,
    [position]: { ...layout[position], blocks: next },
  });
  const change = (next: readonly AuthEmailBlock[], id?: string) =>
    update({ ...settings, layout: withBlocks(next) }, id);
  const label = (type: AuthEmailBlock["type"]) => m[`project_email_block_${type}`]();
  const action = (label: string, message: M, disabled = false) =>
    Button(h, {
      variant: "outline",
      size: "sm",
      props: { type: "button", disabled },
      onPress: message,
    }).children(label);
  const ids = new Set([...blocks, ...target].map((b) => b.id));
  let n = 1;
  while (ids.has(`block-${n}`)) n++;
  const id = `block-${n}`;
  return h.div.class("grid min-w-0 gap-4").children(
    h.small.children(m.project_email_blocks_help()),
    h.div.class("flex flex-wrap gap-2").children(
      action(m.project_email_add_block(), showMenu("add"), blocks.length >= 8),
      menu === "add" &&
        h.div
          .attr("role", "menu")
          .class("flex flex-wrap gap-1")
          .children(
            (["text", "link", "spacer", "divider"] as const).map((type) =>
              Button(h, {
                variant: "outline",
                props: { type: "button" },
                onPress: change([...blocks, create(type, id)], id),
              })
                .attr("role", "menuitem")
                .children(label(type)),
            ),
          ),
    ),
    blocks.map((block, index) => {
      const replace = (next: AuthEmailBlock) =>
        change(blocks.map((b) => (b.id === block.id ? next : b)));
      const move = (to: number) => {
        const next = [...blocks];
        next.splice(index, 1);
        next.splice(to, 0, block);
        return change(next);
      };
      const editing = selected === block.id;
      const title = m.project_email_edit_block({
        type: label(block.type),
        number: String(index + 1),
      });
      const localized = (key: string) => `${key} (${locale.toUpperCase()})`;
      const fallback =
        block.type === "link"
          ? "primary"
          : block.type === "text" && block.tone === "muted"
            ? "mutedForeground"
            : "foreground";
      return h.article
        .key(block.id)
        .class("grid min-w-0 gap-3 rounded border p-3")
        .children(
          Button(h, {
            variant: "ghost",
            class: "justify-start",
            props: { type: "button" },
            onPress: select(editing ? "" : block.id),
          })
            .attr("aria-expanded", editing ? "true" : "false")
            .children(title),
          editing &&
            h.div.class("grid gap-3 min-w-0").children(
              block.type === "text" &&
                field(
                  h,
                  localized(m.project_email_block_content()),
                  block.text[locale],
                  (value) => replace({ ...block, text: { ...block.text, [locale]: value } }),
                  { multiline: true },
                ),
              block.type === "link" &&
                (["label", "url"] as const).map((key) =>
                  field(
                    h,
                    localized(
                      key === "label" ? m.project_email_link_label() : m.project_email_link_url(),
                    ),
                    block.translations[locale][key],
                    (value) =>
                      replace({
                        ...block,
                        translations: {
                          ...block.translations,
                          [locale]: { ...block.translations[locale], [key]: value },
                        },
                      }),
                    {
                      invalid:
                        key === "url" &&
                        !Schema.is(AuthEmailLinkDestination)(block.translations[locale].url),
                    },
                  ),
                ),
              block.type === "spacer" &&
                choice(
                  h,
                  m.project_email_spacer_size(),
                  block.size,
                  AuthEmailGap.literals.map((value) => ({
                    value,
                    label: m[`project_email_${value}`](),
                  })),
                  (size) => replace({ ...block, size }),
                ),
              (block.type === "text" || block.type === "link") &&
                h.div.class("grid min-w-0 gap-3").children(
                  textStyle(
                    h,
                    settings,
                    "body",
                    block.style,
                    (patch) =>
                      replace({
                        ...block,
                        style:
                          patch.color === ""
                            ? Struct.omit(block.style ?? {}, ["color"])
                            : { ...block.style, ...patch },
                      }),
                    replace(
                      block.type === "text"
                        ? Struct.omit(block, ["style", "alignment"])
                        : Struct.omit(block, ["style", "alignment"]),
                    ),
                    align(h, block.alignment ?? "left", (alignment) =>
                      replace({ ...block, alignment }),
                    ),
                    block.type,
                    settings.appearance?.[fallback] ?? emailDefaultColors[fallback],
                  ),
                  (["spacingTop", "spacingBottom"] as const).map((key) =>
                    h.label.class("grid gap-1 text-sm").children(
                      key === "spacingTop"
                        ? m.project_email_block_spacing_top()
                        : m.project_email_block_spacing_bottom(),
                      h.input
                        .attrs({ type: "number", min: "0", max: "96", placeholder: "16" })
                        .class(inputVariants())
                        .value(String(block[key] ?? ""))
                        .on("input", ({ value }) =>
                          replace(
                            value === ""
                              ? block.type === "text"
                                ? Struct.omit(block, [key])
                                : Struct.omit(block, [key])
                              : { ...block, [key]: Number(value) },
                          ),
                        ),
                    ),
                  ),
                ),
              h.div.class("flex gap-1 flex-wrap").children(
                action(m.project_email_move_up(), move(index - 1), index === 0),
                action(m.project_email_move_down(), move(index + 1), index === blocks.length - 1),
                action(
                  other === "header"
                    ? m.project_email_move_to_header()
                    : m.project_email_move_to_footer(),
                  update(
                    {
                      ...settings,
                      layout: {
                        ...withBlocks(blocks.filter((b) => b.id !== block.id)),
                        [other]: { ...layout[other], blocks: [...target, block] },
                      },
                    },
                    block.id,
                    other,
                  ),
                  target.length >= 8,
                ),
                action(
                  m.project_email_delete_block(),
                  change(
                    blocks.filter((b) => b.id !== block.id),
                    "",
                  ),
                ),
              ),
            ),
        );
    }),
    blocks.length > 0 &&
      h.div.children(
        action(m.project_email_section_actions(), showMenu("section")),
        menu === "section" &&
          h.div.attr("role", "menu").children(
            Button(h, { variant: "outline", props: { type: "button" }, onPress: clear })
              .attr("role", "menuitem")
              .children(m.project_email_clear_section()),
          ),
      ),
  );
};
