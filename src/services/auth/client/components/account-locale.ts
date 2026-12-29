import { Effect, Redacted, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Mount } from "effect/ui";
import { Html } from "effect/ui/html";
import { AuthProviderState } from "@krak-stack/auth/auth-provider/html";
import { m } from "@/paraglide/messages";
import { authHttpClient } from "../../../../../packages/sdk/src/components/auth-client-api";
import { notifyAuthChange } from "../../../../../packages/sdk/src/components/auth-provider/events";

const Sync = Mount.make(
  "Auth/SyncLocale",
  {
    args: { baseUrl: Schema.optional(Schema.String), locale: Schema.Literals(["en", "fr"]) },
  },
  (_: HTMLElement, { baseUrl, locale }) =>
    authHttpClient(baseUrl, () => locale).pipe(
      Effect.flatMap((client) => client.auth.updateUser({ payload: { locale } })),
      Effect.tap(() => Effect.sync(notifyAuthChange)),
      Effect.match({ onSuccess: () => false, onFailure: () => true }),
    ),
);

export const AccountLocale = Html.component({
  name: "AccountLocale",
  model: Schema.Boolean,
  message: Schema.Boolean,
  reads: { auth: AuthProviderState },
  restore: false,
}).make({
  init: () => false,
  update: (_, failed) => failed,
  view: (h, failed) => {
    const { session, baseUrl, locale } = h.reads.auth;
    const current = AsyncResult.isSuccess(session) ? Redacted.value(session.value) : null;
    if (
      !current ||
      !locale ||
      current.user.locale === locale ||
      current.session.impersonatedBy ||
      current.session.impersonatedByOrganizationId
    )
      return h.span;
    return h.span
      .key(`${current.user.id}:${locale}`)
      .onMount(Sync({ baseUrl, locale }))
      .children(failed && h.span.attr("role", "alert").children(m.locale_save_error()));
  },
});
