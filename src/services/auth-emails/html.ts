import type { AuthEmailSettings, AuthEmailSection } from "./schema";
import {
  emailDefaultColors,
  emailFontStacks,
  emailGapPixels,
  emailTextStyle,
  type EmailTextRole,
} from "./typography";

export type EmailTheme = Partial<typeof emailDefaultColors>;
type Style = Record<string, string | number | undefined>;

export const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const css = (style: Style) =>
  escapeHtml(
    Object.entries(style)
      .flatMap(([key, value]) =>
        value === undefined
          ? []
          : [
              `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}${typeof value === "number" && key !== "lineHeight" && key !== "fontWeight" ? "px" : ""}`,
            ],
      )
      .join(";"),
  );
const rgb = (hex: string) =>
  /^#[a-f\d]{6}$/i.test(hex)
    ? `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")})`
    : hex;
const table = (html: string, style: Style = {}, align = "") =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="${css(style)}"><tr><td${align}>${html}</td></tr></table>`;
const paragraph = (text: string, style: Style) =>
  `<p style="${css(style)}">${escapeHtml(text)}</p>`;

export const emailHtml = (input: {
  appName: string;
  logo?: string | null;
  locale: "en" | "fr";
  title: string;
  description: string;
  preview: string;
  footer?: string;
  extra?: string;
  notice?: string;
  theme?: EmailTheme;
  layout?: AuthEmailSettings["layout"];
  typography?: AuthEmailSettings["typography"];
  appearance?: AuthEmailSettings["appearance"];
  action: { url: string; label: string } | { code: string };
}) => {
  const { locale, typography, appearance: a, layout, action } = input;
  const colors = { ...emailDefaultColors, ...input.theme };
  const placement = a?.logoPlacement ?? "card";
  const alignment = a?.alignment ?? "left";
  const logo = input.logo
    ? table(
        `<img src="${escapeHtml(input.logo)}" alt="${escapeHtml(input.appName)}" width="${a?.logoWidth ?? 267}" style="display:inline-block;max-width:100%;height:auto">`,
        {},
        ` align="${a?.logoAlignment ?? alignment}" style="${css({ paddingTop: a?.logoSpacingTop ?? 0, paddingBottom: a?.logoSpacingBottom ?? 10, lineHeight: 0 })}"`,
      )
    : "";
  const role = (name: EmailTextRole, defaults: Style) => ({
    ...defaults,
    ...emailTextStyle(typography, name),
  });
  const frame = {
    maxWidth: 600,
    margin: "0 auto",
    color: rgb(colors.foreground),
    overflowWrap: "anywhere",
    wordBreak: "break-word",
  };
  const section = (position: "header" | "footer") => {
    const part = layout?.[position];
    const image = placement === position ? logo : "";
    if (!image && !sectionHasContent(part, locale)) return "";
    const blocks =
      part?.blocks
        .map((block) => {
          if (block.type === "divider")
            return `<hr style="${css({ borderColor: rgb(colors.border) })}">`;
          if (block.type === "spacer")
            return `<div aria-hidden="true" style="height:${emailGapPixels[block.size]}px">&nbsp;</div>`;
          const style = {
            fontSize: 16,
            lineHeight: 1,
            marginTop: block.spacingTop ?? 16,
            marginBottom: block.spacingBottom ?? 16,
            ...emailTextStyle(
              {
                font: typography?.font,
                body: { font: typography?.body?.font, size: typography?.body?.size },
              },
              "body",
              { ...block.style, lineHeight: block.style?.lineHeight ?? 1 },
            ),
            textAlign: block.alignment ?? "left",
          };
          if (block.type === "text")
            return block.text[locale].trim()
              ? paragraph(block.text[locale], {
                  color: rgb(block.tone === "muted" ? colors.mutedForeground : colors.foreground),
                  whiteSpace: "pre-line",
                  ...style,
                })
              : "";
          const { url, label } = block.translations[locale];
          if (!label.trim() || !url) return "";
          const link = {
            color: rgb(colors.primary),
            ...style,
            ...emailTextStyle(undefined, "body", {
              ...block.style,
              underline: block.style?.underline ?? true,
              lineHeight: block.style?.lineHeight ?? 1,
            }),
            marginTop: 0,
            marginBottom: 0,
          };
          return `<p style="${css(style)}"><a href="${escapeHtml(url)}" style="${css(link)}">${escapeHtml(label)}</a></p>`;
        })
        .join("") ?? "";
    const gap = emailGapPixels[part?.gap ?? "medium"];
    return table(image + blocks, {
      ...frame,
      ...(position === "header"
        ? { marginTop: 40, paddingBottom: gap }
        : { marginBottom: 40, paddingTop: gap }),
    });
  };
  const header = section("header"),
    footer = section("footer");
  const help = role("help", { fontSize: 14, lineHeight: "24px", whiteSpace: "pre-line" });
  const content = [
    placement === "card" ? logo : "",
    input.notice && paragraph(input.notice, help),
    `<h1 style="${css(role("heading", { fontSize: 32, fontWeight: 900, marginTop: logo && placement === "card" ? 0 : 10, marginBottom: 16, lineHeight: 1.25 }))}">${escapeHtml(input.title)}</h1>`,
    paragraph(
      input.description,
      role("body", { fontSize: 16, lineHeight: "22px", whiteSpace: "pre-line" }),
    ),
    "code" in action
      ? table(
          paragraph(
            action.code,
            role("code", { fontSize: 30, fontWeight: 700, letterSpacing: "0.1em" }),
          ),
          { backgroundColor: rgb(colors.muted), padding: "4px 16px", borderRadius: 8 },
        )
      : table(
          `<a href="${escapeHtml(action.url)}" style="${css(role("button", { backgroundColor: rgb(colors.primary), color: rgb(colors.primaryForeground), display: "inline-block", padding: "12px 16px", borderRadius: 6, fontSize: 16, fontWeight: 500, textDecoration: "none" }))}">${escapeHtml(action.label)}</a>`,
          { textAlign: typography?.button?.alignment },
        ),
    input.extra && paragraph(input.extra, help),
    input.footer && a?.showFooting !== false && paragraph(input.footer, help),
    a?.showProjectName !== false &&
      paragraph(
        input.appName,
        role("projectName", { fontSize: 12, fontWeight: 700, color: rgb(colors.mutedForeground) }),
      ),
  ]
    .filter(Boolean)
    .join("");
  const card = table(content, {
    ...frame,
    backgroundColor: rgb(colors.card),
    border: `1px solid ${rgb(colors.border)}`,
    padding: a?.padding ?? 32,
    borderRadius: a?.radius ?? 0,
    textAlign: alignment,
    marginTop: header ? 0 : 40,
    marginBottom: footer ? 0 : 40,
  });
  const poppins =
    [header, card, footer].some((html) => html.includes("font-family:Poppins")) ||
    typography?.font === "poppins";
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8">${poppins ? '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&amp;display=swap">' : ""}</head><body style="${css({ padding: "0 16px", backgroundColor: rgb(colors.background), fontFamily: emailFontStacks[typography?.font ?? "sans"] })}"><div style="display:none;max-height:0;overflow:hidden" data-skip-in-text="true">${escapeHtml(input.preview)}</div>${header}${card}${footer}</body></html>`;
};

export const sectionHasContent = (section: AuthEmailSection | undefined, locale: "en" | "fr") =>
  section?.blocks.some((block) => {
    switch (block.type) {
      case "text":
        return !!block.text[locale].trim();
      case "link":
        return !!block.translations[locale].label.trim() && !!block.translations[locale].url;
      case "divider":
        return true;
      case "spacer":
        return false;
    }
  }) ?? false;

export const sectionPlainText = (section: AuthEmailSection | undefined, locale: "en" | "fr") =>
  section?.blocks
    .flatMap((block) =>
      block.type === "text"
        ? [block.text[locale].trim()]
        : block.type === "link" &&
            block.translations[locale].label.trim() &&
            block.translations[locale].url
          ? [`${block.translations[locale].label}: ${block.translations[locale].url}`]
          : [],
    )
    .filter(Boolean)
    .join("\n\n");
