import { VerifyEmailLive } from "@krak-stack/auth/verify-email/html";

import type { Html } from "effect/ui/html";
import { type AuthPageContext, type Message, navigate } from "./navigation";
export const Verify = (
  h: Html.H<typeof Message.Type>,
  { common, signin, defaultRedirectTo }: AuthPageContext,
) =>
  VerifyEmailLive(h, {
    props: { ...common, initialEmail: signin.initialEmail },
    onEmit: { Verified: () => navigate(defaultRedirectTo) },
  });
