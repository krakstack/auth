import type { Html } from "effect/ui/html";
import { choice } from "@/components/choice";
import { field } from "@/components/fields";
import { Button } from "@/components/effectcn/button";
import { m } from "@/paraglide/messages";
import {
  AuthEmailAlignment,
  AuthEmailFont,
  emailSizeOptions,
  type AuthEmailSettings,
  type AuthEmailTextStyle,
} from "@/services/auth-emails/schema";
import {
  emailDefaultTextSizes,
  emailRoleIsBold,
  resolveEmailRoleColor,
  resolveEmailTextFormatting,
  type EmailTextRole,
} from "@/services/auth-emails/typography";

export const align = <M>(
  h: Html.H<M>,
  value: typeof AuthEmailAlignment.Type,
  change: (value: typeof AuthEmailAlignment.Type) => M,
  label = m.project_email_alignment(),
  key: string = label,
) =>
  choice(
    h,
    label,
    value,
    AuthEmailAlignment.literals.map((value) => ({ value, label: m[`project_email_${value}`]() })),
    change,
    key,
  );

export const color = <M>(
  h: Html.H<M>,
  label: string,
  value: string,
  change: (value: string) => M,
  placeholder = "#FFFFFF",
) =>
  h.div.class("flex items-end gap-2").children(
    field(h, label, value, change, {
      placeholder,
      invalid: !!value && !/^#[0-9a-f]{6}$/i.test(value),
    }),
    h.input
      .attr("type", "color")
      .attr("aria-label", m.project_email_choose_color({ field: label }))
      .value(value || placeholder)
      .on("input", ({ value }) => change(value.toUpperCase())),
  );
type Style =
  | AuthEmailTextStyle
  | NonNullable<NonNullable<AuthEmailSettings["typography"]>[EmailTextRole]>;
export const textStyle = <M>(
  h: Html.H<M>,
  settings: AuthEmailSettings,
  role: EmailTextRole,
  style: Style | undefined,
  patch: (patch: Style) => M,
  reset: M,
  alignment: ReturnType<typeof align<M>>,
  block?: "link" | "text",
  fallbackColor?: string,
) => {
  const formatting = resolveEmailTextFormatting(style, {
    bold: !block && emailRoleIsBold(role),
    underline: block === "link",
  });
  const font =
    style?.font ??
    (block ? settings.typography?.body?.font : undefined) ??
    settings.typography?.font ??
    "sans";
  const size =
    style?.size ??
    (block ? settings.typography?.body?.size : undefined) ??
    emailDefaultTextSizes[role];
  return h.div.class("grid gap-3 min-w-0").children(
    h.div.class("grid gap-2 sm:grid-cols-3 min-w-0").children(
      choice(
        h,
        m.project_email_font(),
        font,
        AuthEmailFont.literals.map((value) => ({
          value,
          label: m[`project_email_font_${value}`](),
        })),
        (font) => patch({ font }),
        role + "-font",
      ),
      choice(
        h,
        m.project_email_font_size(),
        String(size),
        emailSizeOptions[role].map((n) => ({ value: String(n), label: `${n} px` })),
        (value) => patch({ size: emailSizeOptions[role].find((n) => String(n) === value) }),
        role + "-size",
      ),
      alignment,
    ),
    h.div.class("flex flex-wrap gap-1").children(
      (["bold", "italic", "underline", "strikethrough"] as const).map((key) =>
        Button(h, {
          props: { type: "button" },
          variant: formatting[key] ? "secondary" : "outline",
          size: "sm",
          onPress: patch({ [key]: !formatting[key] }),
        })
          .attr("aria-pressed", formatting[key] ? "true" : "false")
          .children(m[`project_email_${key}`]()),
      ),
    ),
    color(
      h,
      m.project_email_foreground(),
      style?.color ?? "",
      (color) => patch({ color }),
      fallbackColor ?? resolveEmailRoleColor(settings, role),
    ),
    Button(h, { props: { type: "button" }, variant: "outline", onPress: reset }).children(
      m.project_email_reset_text_style(),
    ),
  );
};
