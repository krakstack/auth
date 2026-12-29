import { SigninLive } from "@krak-stack/auth/signin/html";
import type { SigninPageProps } from "@krak-stack/auth/signin/html";
import type { Html } from "effect/ui/html";
import { type AuthPageContext, Message, navigate } from "./navigation";
export const SignIn = (
  h: Html.H<typeof Message.Type>,
  {
    common,
    signin,
    oauthQuery,
    methods,
  }: AuthPageContext & { methods?: SigninPageProps["methods"] },
) =>
  SigninLive(h, {
    props: { ...common, ...signin, oauthQuery, methods },
    onEmit: { Navigate: ({ href }) => navigate(href), StepChanged: Message.Step },
  });
