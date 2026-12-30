import { Effect, Schema } from "effect";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ThemeSwitcher } from "@krak-stack/registry/theme-switcher/html";
import { LocaleSwitcher } from "@krak-stack/registry/locale-switcher/html";
import { getLocale, locales, localizeUrl, setLocale } from "@/paraglide/runtime";
import { follow } from "@/navigation";

const Theme = Schema.Literals(["light", "dark", "system"]);
const Message = UiSchema.TaggedEnum({ Theme: { value: Theme }, Locale: { locale: Schema.String } });
const Apply = Command.make("Site/Theme", { args: { theme: Theme } }, ({ theme }) =>
  Effect.sync(() => {
    const dark =
      theme === "dark" ||
      (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }),
);
export const SyncLocale = Command.make(
  "Site/SyncLocale",
  { args: { locale: Schema.Literals(locales) } },
  ({ locale }) =>
    Effect.promise(async () => {
      await setLocale(locale, { reload: false });
    }),
);
export const Preferences = Html.component({
  name: "Preferences",
  model: Theme,
  message: Message,
  restore: false,
}).make({
  init: () =>
    globalThis.document?.documentElement.dataset.theme === "dark"
      ? "dark"
      : globalThis.document?.documentElement.dataset.theme === "light"
        ? "light"
        : "system",
  update: {
    Theme: ($, { value }) => $.set(value).run(Apply.make({ theme: value }).pipe(Command.asNoop)),
    Locale: ($, { locale }) =>
      $.run(follow(localizeUrl(location.href, { locale: locale === "fr" ? "fr" : "en" }).href)),
  },
  view: (h, value) =>
    h.div.class("flex gap-2 items-center [&>div>button]:size-9 [&>div>button]:shadow-xs").children(
      ThemeSwitcher(h, { props: { value }, onEmit: { ThemeChanged: Message.Theme } }),
      LocaleSwitcher(h, {
        props: { locale: getLocale(), locales },
        onEmit: { LocaleChanged: Message.Locale },
      }),
    ),
});
