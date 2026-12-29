import { emailHtml, sectionPlainText, type EmailTheme } from "./html";
import { Effect, Schema } from "effect";
import { m } from "@/paraglide/messages";
import { resolveAuthEmailContent } from "./content";
import type { AuthEmailKind, AuthEmailSettings } from "./schema";
export class AuthEmailRenderError extends Schema.TaggedError<
  AuthEmailRenderError,
  { readonly brand: unique symbol }
>()("AuthEmailRenderError", {}) {}

type EmailAction =
  | { kind: Exclude<AuthEmailKind, "reset-password">; otp: string }
  | { kind: "reset-password"; url: string };

export const renderAuthEmail = Effect.fn("AuthEmails.render")(function* (input: {
  action: EmailAction;
  locale: "en" | "fr";
  appName: string;
  logo?: string | null | undefined;
  theme?: EmailTheme | undefined;
  settings?: AuthEmailSettings | undefined;
  notice?: string | undefined;
}) {
  const content = resolveAuthEmailContent({
    ...input,
    kind: input.action.kind,
    code: input.action.kind === "reset-password" ? undefined : input.action.otp,
  });
  const expiry =
    input.action.kind === "reset-password"
      ? undefined
      : m.email_otp_expiry({}, { locale: input.locale });
  const props = {
    appName: input.appName,
    logo: input.logo ?? null,
    theme: { ...input.theme, ...input.settings?.appearance },
    appearance: input.settings?.appearance,
    locale: input.locale,
    title: content.title,
    description: content.body,
    preview: content.preview,
    footer: content.footer,
    extra: expiry,
    notice: input.notice,
    layout: input.settings?.layout,
    typography: input.settings?.typography,
  };
  const html = yield* Effect.try({
    try: () =>
      emailHtml({
        ...props,
        action:
          input.action.kind === "reset-password"
            ? { url: input.action.url, label: content.action }
            : { code: input.action.otp },
      }),
    catch: () => new AuthEmailRenderError({}),
  });
  const action =
    input.action.kind === "reset-password"
      ? `${content.action}: ${input.action.url}`
      : input.action.otp;
  const text = [
    sectionPlainText(input.settings?.layout?.header, input.locale),
    input.notice,
    content.title,
    content.body,
    action,
    expiry,
    input.settings?.appearance?.showFooting !== false ? content.footer : undefined,
    input.settings?.appearance?.showProjectName !== false ? input.appName : undefined,
    sectionPlainText(input.settings?.layout?.footer, input.locale),
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject: content.subject, html, text };
});
