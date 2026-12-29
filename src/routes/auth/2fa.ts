import { TwoFactorLive } from "@krak-stack/auth/two-factor/html";
import { SiteRoute } from "@/router";

import type { Html } from "effect/ui/html";
import { type AuthPageContext, type Message, navigate } from "./navigation";
export const TwoFactor = (
  h: Html.H<typeof Message.Type>,
  { common, oauthQuery }: AuthPageContext,
) =>
  TwoFactorLive(h, {
    props: {
      ...common,
      oauthQuery,
      signInHref: SiteRoute.SignIn.href({ params: { locale: common.locale } }),
    },
    onEmit: { Authenticated: ({ redirectTo }) => navigate(redirectTo) },
  });
