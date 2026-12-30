import { Schema } from "effect";
import { Html } from "effect/ui/html";
import { Menu } from "effect/ui/kit";
import {
  ArrowRight,
  Blocks,
  Building2,
  Check,
  Globe2,
  KeyRound,
  Menu as MenuIcon,
  Network,
  Paintbrush,
  ServerCog,
  ShieldCheck,
  Users,
} from "@krak-stack/registry/lucide-effect";
import { AppBrand } from "@krak-stack/registry/app-brand/html";
import { buttonVariants } from "@/components/effectcn/button";
import { MenuLinkItem, MenuPopup, MenuPositioner, MenuTrigger } from "@/components/effectcn/menu";
import { Preferences } from "@/components/preferences";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";
const methods = [
  {
    title: m.home_method_proxy,
    description: m.home_method_proxy_description,
    slug: "proxy",
    icon: Network,
    recommended: true,
    marker: "01",
  },
  {
    title: m.home_method_oauth,
    description: m.home_method_oauth_description,
    slug: "oauth",
    icon: KeyRound,
    marker: "02",
  },
  {
    title: m.home_method_domain,
    description: m.home_method_domain_description,
    slug: "subdomain",
    icon: Globe2,
    marker: "03",
  },
];

const features = [
  {
    title: m.home_feature_sessions,
    description: m.home_feature_sessions_description,
    icon: ShieldCheck,
  },
  {
    title: m.home_feature_orgs,
    description: m.home_feature_orgs_description,
    icon: Building2,
  },
  {
    title: m.home_feature_branding,
    description: m.home_feature_branding_description,
    icon: Paintbrush,
  },
  {
    title: m.home_feature_service,
    description: m.home_feature_service_description,
    icon: ServerCog,
  },
];

const MobileMenu = Html.component({
  name: "HomeMobileMenu",
  model: Schema.Boolean,
  message: Schema.Boolean,
  restore: false,
}).make({
  init: () => false,
  update: (_, open) => open,
  view: (h, open) => {
    const items = [
      { value: "docs", label: m.home_view_docs(), href: localizeHref("/docs") },
      { value: "github", label: m.home_github(), href: "https://github.com/krakcons/krakstack-auth" },
    ];
    return Menu(h, {
      props: { open, align: "end", items },
      onEmit: {
        RequestedOpen: () => true,
        RequestedClose: () => false,
        Picked: () => undefined,
        Highlighted: () => undefined,
        RequestedQuery: () => undefined,
        Settled: () => undefined,
      },
      view: (menu) =>
        h.div.class("md:hidden").children(
          MenuTrigger(h, menu, { size: "icon", class: "size-9 shadow-xs" })
            .attr("aria-label", m.home_menu())
            .children(MenuIcon(h)),
          MenuPositioner(h, menu).children(
            MenuPopup(h, menu).children(
              ...items.map(({ value, label, href }) =>
                MenuLinkItem(h, menu, { value, href, closeOnClick: true }).children(label),
              ),
            ),
          ),
        ),
    });
  },
});

export const Home = Html.component({
  name: "Home",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: () => null,
  view: (h) =>
    h.div.class("min-h-screen overflow-hidden").children(
      h.header
        .class(
          "bg-background/90 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-30 border-b backdrop-blur-xl",
        )
        .children(
          h.nav.class("mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6").children(
            AppBrand(h, {
              props: { label: m.sidebar_brand(), subtitle: m.sidebar_brand_subtitle() },
              slots: { icon: Users(h, { size: 18 }) },
            }),
            h.div.class("ml-auto flex shrink-0 items-center gap-2 text-sm").children(
              h.a
                .class(
                  "text-muted-foreground hover:text-foreground hidden px-2 transition-colors md:inline-flex",
                )
                .attr("href", localizeHref("/docs"))
                .children(m.home_view_docs()),
              h.a
                .class(
                  "text-muted-foreground hover:text-foreground hidden items-center gap-1.5 px-2 transition-colors md:inline-flex",
                )
                .attr("href", "https://github.com/krakcons/krakstack-auth")
                .attr("target", "_blank")
                .attr("rel", "noreferrer")
                .children(
                  h.svg
                    .attrs({
                      "aria-hidden": "true",
                      viewBox: "0 0 16 16",
                      fill: "currentColor",
                      class: "size-4",
                    })
                    .children(
                      h.path.attr(
                        "d",
                        "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.19 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z",
                      ),
                    ),
                  m.home_github(),
                ),
              MobileMenu(h, {}),
              Preferences(h, {}),
            ),
          ),
        ),
      h.main.children(
        h.section.class("relative border-b").children(
          h.div
            .class(
              "pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_76%_38%,color-mix(in_oklab,var(--secondary)_32%,transparent),transparent_32%)]",
            )
            .children(),
          h.div
            .class(
              "pointer-events-none absolute inset-0 [background-image:linear-gradient(var(--foreground)_1px,transparent_1px),linear-gradient(90deg,var(--foreground)_1px,transparent_1px)] [background-size:48px_48px] opacity-[0.035]",
            )
            .children(),
          h.div
            .class(
              "relative mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:py-32",
            )
            .children(
              h.div.children(
                h.div
                  .class(
                    "text-primary mb-6 flex items-center gap-3 font-mono text-xs font-semibold tracking-[0.18em] uppercase",
                  )
                  .children(h.span.class("bg-primary h-px w-8").children(), m.home_eyebrow()),
                h.h1
                  .class(
                    "max-w-4xl text-5xl leading-[1.02] font-semibold tracking-[-0.045em] sm:text-6xl lg:text-7xl",
                  )
                  .children(m.home_heading()),
                h.p
                  .class("text-muted-foreground mt-7 max-w-2xl text-lg leading-8 sm:text-xl")
                  .children(m.home_description()),
                h.div.class("mt-9 flex flex-col gap-3 sm:flex-row").children(
                  h.a
                    .class(buttonVariants({ size: "lg", class: "px-2.5 shadow-none" }))
                    .attr("href", localizeHref("/docs/setup"))
                    .children(m.home_view_docs(), ArrowRight(h, { className: "size-4" })),
                  h.a
                    .class(
                      buttonVariants({
                        size: "lg",
                        variant: "outline",
                        class: "px-2.5 shadow-none",
                      }),
                    )
                    .attr("href", "https://github.com/krakcons/krakstack-auth")
                    .attr("target", "_blank")
                    .attr("rel", "noreferrer")
                    .children(m.home_github()),
                ),
              ),
              AuthPreview(h),
            ),
        ),
        h.section
          .class("border-b")
          .children(
            h.div
              .class(
                "mx-auto grid max-w-7xl divide-y px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-y-0",
              )
              .children(
                Stat(h, m.home_stat_protocol(), m.home_stat_protocol_detail()),
                Stat(h, m.home_stat_deploy(), m.home_stat_deploy_detail()),
                Stat(h, m.home_stat_ui(), m.home_stat_ui_detail()),
              ),
          ),
        h.section.class("mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28").children(
          SectionHeading(
            h,
            m.home_methods_kicker(),
            m.home_methods_title(),
            m.home_methods_description(),
          ),
          h.div
            .class("bg-border mt-12 grid gap-px overflow-hidden rounded-xl border lg:grid-cols-3")
            .children(
              methods.map((method) =>
                h.a
                  .class(
                    "group bg-background hover:bg-muted/50 relative flex min-h-72 flex-col p-7 transition-colors",
                  )
                  .key(method.marker)
                  .attr("href", localizeHref(`/docs/${method.slug}`))
                  .children(
                    h.div
                      .class("flex items-start justify-between")
                      .children(
                        h.div
                          .class(
                            "bg-secondary text-secondary-foreground flex size-11 items-center justify-center rounded-lg",
                          )
                          .children(method.icon(h, { className: "size-5" })),
                        h.span
                          .class("text-muted-foreground font-mono text-xs")
                          .children(method.marker),
                      ),
                    h.div.class("mt-auto pt-10").children(
                      h.div
                        .class("flex items-center gap-2")
                        .children(
                          h.h3.class("text-xl font-semibold").children(method.title()),
                          method.recommended
                            ? h.span
                                .class("rounded bg-secondary text-xs px-2 py-1")
                                .children(m.home_method_proxy_badge())
                            : null,
                        ),
                      h.p
                        .class("text-muted-foreground mt-3 text-sm leading-6")
                        .children(method.description()),
                      ArrowRight(h, {
                        className:
                          "text-muted-foreground group-hover:text-foreground mt-6 size-4 transition-transform group-hover:translate-x-1",
                      }),
                    ),
                  ),
              ),
            ),
        ),
        h.section
          .class("bg-foreground text-background")
          .children(
            h.div
              .class(
                "mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[0.75fr_1.25fr]",
              )
              .children(
                h.div.children(
                  h.p
                    .class(
                      "text-background/60 font-mono text-xs font-semibold tracking-[0.18em] uppercase",
                    )
                    .children(m.home_platform_kicker()),
                  h.h2
                    .class(
                      "mt-5 max-w-md text-3xl leading-tight font-semibold tracking-tight sm:text-4xl",
                    )
                    .children(m.home_platform_title()),
                ),
                h.div
                  .class("grid gap-x-10 gap-y-10 sm:grid-cols-2")
                  .children(
                    features.map((feature) =>
                      h.article
                        .key(feature.title())
                        .children(
                          feature.icon(h, { className: "text-secondary mb-5 size-6" }),
                          h.h3.class("text-base font-semibold").children(feature.title()),
                          h.p
                            .class("text-background/65 mt-2 text-sm leading-6")
                            .children(feature.description()),
                        ),
                    ),
                  ),
              ),
          ),
        h.section.class("mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28").children(
          h.div
            .class(
              "bg-secondary text-secondary-foreground relative overflow-hidden rounded-2xl p-8 sm:p-12 lg:flex lg:items-end lg:justify-between",
            )
            .children(
              Blocks(h, { className: "absolute -top-10 -right-8 size-52 opacity-[0.07]" }),
              h.div
                .class("relative max-w-2xl")
                .children(
                  h.h2
                    .class("text-3xl font-semibold tracking-tight sm:text-4xl")
                    .children(m.home_cta_title()),
                  h.p
                    .class("mt-4 max-w-xl leading-7 opacity-75")
                    .children(m.home_cta_description()),
                ),
              h.a
                .class(`${buttonVariants({ size: "lg" })} relative mt-8 lg:mt-0`)
                .attr("href", localizeHref("/docs/self-hosting"))
                .children(m.home_get_started(), ArrowRight(h, { className: "size-4" })),
            ),
        ),
      ),
      h.footer
        .class("border-t")
        .children(
          h.div
            .class(
              "text-muted-foreground mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6",
            )
            .children(
              h.span.children(m.home_footer()),
              h.div
                .class("flex gap-5")
                .children(
                  h.a
                    .class("hover:text-foreground")
                    .attr("href", localizeHref("/docs"))
                    .children(m.home_view_docs()),
                  h.a
                    .class("hover:text-foreground")
                    .attr("href", "https://github.com/krakcons/krakstack-auth")
                    .attr("target", "_blank")
                    .attr("rel", "noreferrer")
                    .children(m.home_github()),
                ),
            ),
        ),
    ),
});
const AuthPreview = <M>(h: Html.H<M>) =>
  h.div
    .class("relative isolate mx-auto w-full max-w-lg lg:ml-auto")
    .children(
      h.div
        .class("bg-card shadow-foreground/10 overflow-hidden rounded-xl border shadow-2xl")
        .children(
          h.div
            .class("bg-muted/60 flex h-11 items-center gap-2 border-b px-4")
            .children(
              h.span.class("size-2.5 rounded-full bg-red-400/70").children(),
              h.span.class("size-2.5 rounded-full bg-amber-400/70").children(),
              h.span.class("size-2.5 rounded-full bg-emerald-400/70").children(),
              h.div
                .class(
                  "bg-background text-muted-foreground ml-3 flex h-6 flex-1 items-center rounded border px-3 font-mono text-[10px]",
                )
                .children("auth.your-product.com/sign-in"),
            ),
          h.div
            .class("grid min-h-96 sm:grid-cols-[0.72fr_1.28fr]")
            .children(
              h.div
                .class(
                  "bg-primary text-primary-foreground hidden flex-col justify-between p-6 sm:flex",
                )
                .children(
                  Users(h, { className: "size-8" }),
                  h.div.children(
                    h.div
                      .class("mb-3 flex gap-1")
                      .children(
                        h.span.class("h-1 w-7 rounded-full bg-current").children(),
                        h.span.class("h-1 w-3 rounded-full bg-current opacity-30").children(),
                        h.span.class("h-1 w-3 rounded-full bg-current opacity-30").children(),
                      ),
                    h.p.class("text-sm leading-6 opacity-80").children(m.home_preview_identity()),
                  ),
                ),
              h.div
                .class("flex flex-col justify-center p-7 sm:p-9")
                .children(
                  h.div
                    .class(
                      "bg-secondary text-secondary-foreground mb-6 flex size-10 items-center justify-center rounded-lg",
                    )
                    .children(Users(h, { className: "size-5" })),
                  h.div.class("bg-foreground h-5 w-36 rounded").children(),
                  h.div
                    .class("bg-muted-foreground/25 mt-3 h-2.5 w-52 max-w-full rounded")
                    .children(),
                  h.div
                    .class("mt-7 space-y-3")
                    .children(
                      h.div.class("h-10 rounded-md border").children(),
                      h.div.class("h-10 rounded-md border").children(),
                      h.div
                        .class("bg-primary flex h-10 items-center justify-center rounded-md")
                        .children(Check(h, { className: "text-primary-foreground size-4" })),
                    ),
                  h.div
                    .class("mt-5 flex items-center gap-3")
                    .children(
                      h.span.class("bg-border h-px flex-1").children(),
                      h.span
                        .class("text-muted-foreground font-mono text-[9px] uppercase")
                        .children("OAuth"),
                      h.span.class("bg-border h-px flex-1").children(),
                    ),
                  h.div
                    .class("mt-5 grid grid-cols-2 gap-3")
                    .children(
                      h.div.class("h-9 rounded-md border").children(),
                      h.div.class("h-9 rounded-md border").children(),
                    ),
                ),
            ),
        ),
      h.div
        .class("bg-secondary absolute -right-5 -bottom-5 -z-10 h-40 w-40 rounded-xl opacity-70")
        .children(),
    );
const SectionHeading = <M>(h: Html.H<M>, kicker: string, title: string, description: string) =>
  h.div
    .class("grid gap-5 lg:grid-cols-[0.8fr_1.2fr] lg:items-end")
    .children(
      h.div.children(
        h.p
          .class("text-primary font-mono text-xs font-semibold tracking-[0.18em] uppercase")
          .children(kicker),
        h.h2
          .class("mt-4 max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl")
          .children(title),
      ),
      h.p
        .class("text-muted-foreground max-w-xl text-base leading-7 lg:ml-auto")
        .children(description),
    );
const Stat = <M>(h: Html.H<M>, title: string, detail: string) =>
  h.div
    .class("flex items-center gap-4 px-2 py-7 md:px-8")
    .children(
      h.span.class("bg-primary size-2 rounded-full").children(),
      h.div.children(
        h.div.class("text-sm font-semibold").children(title),
        h.div.class("text-muted-foreground mt-0.5 text-xs").children(detail),
      ),
    );
