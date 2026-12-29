import { ResetPasswordLive } from "@krak-stack/auth/reset-password/html";
import { localizeHref } from "@/paraglide/runtime";

import type { Html } from "effect/ui/html";
import { type AuthPageContext, type Message, navigate } from "./navigation";
export const Reset = (h: Html.H<typeof Message.Type>, { common, reset }: AuthPageContext) =>
  ResetPasswordLive(h, {
    props: {
      ...reset,
      signInHref: localizeHref(reset.signInHref, { locale: common.locale }),
      locale: common.locale,
      baseUrl: common.baseUrl,
    },
    onEmit: () => navigate(reset.signInHref),
  });
