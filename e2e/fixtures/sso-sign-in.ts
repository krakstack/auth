import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { SigninLive } from "@krak-stack/auth/signin/html";
import { authContext } from "@/services/auth/client";
import "../../src/styles.css";
const Fixture = Html.component({
  name: "SignInFixture",
  model: Schema.Boolean,
  message: Schema.String,
}).make({
  init: () => false,
  update: (_, href) => href === "/sso-complete",
  view: (h, complete) =>
    complete
      ? h.p.attr("role", "status").children("SSO redirect requested")
      : SigninLive(h, {
          props: {
            ...authContext(new URL(location.href)).signin,
            baseUrl: location.origin,
            locale: "en",
          },
          onEmit: { Navigate: ({ href }) => href, StepChanged: () => undefined },
        }),
});
Effect.runFork(
  BrowserHost.mount(Fixture, {}, document.getElementById("root")!).pipe(
    Layer.launch,
    Effect.tapCause(Effect.logError),
  ),
);
