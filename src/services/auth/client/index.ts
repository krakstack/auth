import { Option, Redacted, Schema } from "effect";
import { getOAuthAuthorizationQuery } from "@krak-stack/auth/oauth/authorization";
import { AuthRedirectURLFromString } from "../../../../packages/sdk/src/auth/schema";
import {
  getLastUsedLoginMethod,
  readLoginHint,
} from "../../../../packages/sdk/src/components/login-hint";
import {
  passwordResetCallbackUrl,
  passwordResetConfirmation,
  passwordResetSearch,
} from "../../../../packages/sdk/src/components/password-reset";
export const authBaseUrl = import.meta.env.VITE_KRAKSTACK_AUTH_URL ?? import.meta.env.VITE_SITE_URL;

export const authContext = (url: URL) => {
  const params = url.searchParams;
  const target =
    params.get("callbackURL") ??
    params.get("redirect") ??
    params.get("redirectTo") ??
    params.get("returnTo");
  const decode = Schema.decodeUnknownOption(AuthRedirectURLFromString(url.origin));
  const redirect = target && Option.isSome(decode(target)) ? target : "/admin";
  const signed = getOAuthAuthorizationQuery(url.search);
  const defaultRedirectTo = signed ? `/api/auth/oauth2/authorize?${signed}` : redirect;
  const social = new URL(defaultRedirectTo, url);
  if (signed) {
    const prompt = social.searchParams
      .get("prompt")
      ?.split(" ")
      .filter((p) => p !== "login")
      .join(" ");
    if (prompt) social.searchParams.set("prompt", prompt);
    else social.searchParams.delete("prompt");
  }
  const method = params.get("method");
  const initialEmail = readLoginHint(params);
  const token = params.get("token");
  const errorURL = new URL(url);
  errorURL.searchParams.delete("error");
  return {
    provider: {
      baseUrl: authBaseUrl,
      projectId: import.meta.env.VITE_KRAKSTACK_AUTH_PROJECT_ID || params.get("projectId"),
      clientId: params.get("client_id") ?? undefined,
      host: url.host,
      rootHost: URL.parse(target ?? params.get("redirect_uri") ?? "")?.host,
    },
    defaultRedirectTo,
    oauthQuery: signed ? Redacted.make(signed) : undefined,
    signin: {
      initialEmail,
      initialMethod: Option.getOrUndefined(
        Schema.decodeUnknownOption(Schema.Literals(["password", "emailOtp"]))(method),
      ),
      lastUsed: getLastUsedLoginMethod() ?? undefined,
      organizationSlug: params.get("organizationSlug") ?? undefined,
      errorCallbackURL: errorURL.href,
      socialCallbackURL: social.href,
      search: url.search,
    },
    reset: {
      initialEmail,
      token: token ? Redacted.make(token) : undefined,
      confirmation: token ? undefined : (passwordResetConfirmation(url.search) ?? undefined),
      redirectTo: passwordResetCallbackUrl(url.search, url.origin, initialEmail || undefined),
      signInHref: `/sign-in?${new URLSearchParams(passwordResetSearch(url.search))}`,
    },
  };
};
