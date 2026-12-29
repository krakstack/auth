import { Effect, Option, Redacted, Schema } from "effect";
import { Command, Mount, Router, Component } from "effect/ui";
import { getLocale, localizeHref } from "./paraglide/runtime";
import { SiteRoute } from "./router";

// SDK callbacks can be absolute, unlocalized or carry signed query strings.
// Only rewrite a local pathname; leave the original query and fragment intact.
export const destination = (href: string, current: URL, locale: "en" | "fr") => {
  const url = new URL(href, current);
  if (url.origin !== current.origin || url.pathname.startsWith("//")) return url.href;
  const path = Option.isSome(SiteRoute.parse(url.pathname))
    ? url.pathname
    : localizeHref(url.pathname, { locale });
  return Option.isSome(SiteRoute.parse(path)) ? path + url.search + url.hash : url.href;
};

export const SecretHref = Schema.Redacted(Schema.String, { disallowJsonEncode: true });
export class Navigate extends Command.Service<Navigate>()("Site/Navigate", {
  args: { href: SecretHref, replace: Schema.optional(Schema.Boolean) },
}) {
  static layer = this.toLayer(
    Effect.map(
      Router.Router,
      (router) =>
        ({ href, replace }) =>
          router
            .navigate(destination(Redacted.value(href), new URL(location.href), getLocale()), {
              replace,
            })
            .pipe(Effect.asVoid),
    ),
  );
}
export const follow = (href: string, replace = false) =>
  Navigate.make({ href: Redacted.make(href), replace }).pipe(Command.asNoop);

export const Redirect = Mount.make(
  "Site/Redirect",
  { args: { href: Schema.String } },
  (_: HTMLElement, { href }) =>
    Router.Router.use((router) => router.navigate(href, { replace: true })).pipe(
      Effect.as(Component.noop),
    ),
);
