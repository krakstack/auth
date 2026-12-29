import { Redacted, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { writeLoginHint } from "../../../packages/sdk/src/components/login-hint";
import type { authContext } from "@/services/auth/client";
import type { Locale } from "@/paraglide/runtime";
import { follow, SecretHref } from "@/navigation";
export type AuthPageContext = ReturnType<typeof authContext> & {
  common: { locale: Locale; baseUrl?: string; defaultRedirectTo: string };
};
export const Message = UiSchema.TaggedEnum({
  Navigate: { href: SecretHref },
  Step: { email: Schema.String, method: Schema.optional(Schema.String) },
});
export const navigate = (href: string) => Message.Navigate({ href: Redacted.make(href) });
export const updateStep = (event: typeof Message.cases.Step.Type) => {
  const url = new URL(location.href);
  writeLoginHint(url.searchParams, event.email);
  if (event.method) url.searchParams.set("method", event.method);
  else url.searchParams.delete("method");
  return follow(url.href, true);
};
