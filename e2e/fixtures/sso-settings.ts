import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { OrganizationSwitcher } from "@krak-stack/auth/organization-switcher/html";
import "../../src/styles.css";
const Settings = Html.component({
  name: "OrganizationSettingsFixture",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: () => null,
  view: (h) =>
    OrganizationSwitcher(h, {
      props: {
        baseUrl: location.origin,
        locale: "en",
        features: { organizationCreation: false, userInvitations: false },
      },
    }),
});
Effect.runFork(
  BrowserHost.mount(Settings, {}, document.getElementById("root")!).pipe(
    Layer.launch,
    Effect.tapCause(Effect.logError),
  ),
);
