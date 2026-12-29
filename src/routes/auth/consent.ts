import { OAuthConsentLive, readConsentAuthorization } from "@krak-stack/auth/oauth-consent/html";
import { m } from "@/paraglide/messages";
import type { Html } from "effect/ui/html";
import { type AuthPageContext, Message } from "./navigation";
export const Consent = (h: Html.H<typeof Message.Type>, { common }: AuthPageContext) =>
  OAuthConsentLive(h, {
    props: {
      locale: common.locale,
      baseUrl: common.baseUrl,
      authorization: readConsentAuthorization(location.search),
      messages: {
        title: m.consent_title(),
        description: m.consent_description({ clientName: "{clientName}" }),
        descriptionWithEmail: m.consent_description_with_email({
          clientName: "{clientName}",
          email: "{email}",
        }),
        requestedScopes: m.consent_requested_scopes(),
        allow: m.consent_authorize(),
        deny: m.consent_deny(),
        error: m.consent_error(),
        invalidRequest: m.consent_invalid_request(),
        notice: m.consent_trust_notice(),
        permissions: {
          "mcp:read": { title: m.consent_permission_read() },
          "mcp:write": { title: m.consent_permission_write() },
          offline_access: {
            title: m.consent_permission_offline(),
            description: m.consent_permission_offline_description(),
          },
          openid: { title: m.consent_permission_identity() },
          profile: { title: m.consent_permission_profile() },
          email: { title: m.consent_permission_email() },
        },
      },
    },
    onEmit: { Navigate: ({ url }) => Message.Navigate({ href: url }) },
  });
