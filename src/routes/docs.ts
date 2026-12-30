import { Effect, Schema } from "effect";
import { Mount, Component } from "effect/ui";
import type { Html } from "effect/ui/html";
import { createDocs } from "@krak-stack/registry/docs/html";
import { MarkdownContent } from "@krak-stack/registry/markdown/html";
import type { DocsDocument } from "@krak-stack/registry/docs/client";
import { Preferences } from "@/components/preferences";
import { m } from "@/paraglide/messages";
import { localizeHref, type Locale } from "@/paraglide/runtime";
import type { docsRequest } from "@/router";
import { makeHtmlPreviewMount } from "../../packages/sdk/src/components/html-preview.fixture";

type Props = { locale: Locale };
type PreviewModule =
  | { Preview: Component.Members<string, Props, null, never, never, never, Html.Elements> }
  | {
      mountPreview: (
        props: Props,
      ) => (node: HTMLElement, signal: AbortSignal) => Promise<() => void>;
    };
const previews = import.meta.glob<PreviewModule>(
  "/packages/sdk/src/components/*/{html,*.html}.preview.ts",
);
const Preview = Mount.make(
  "Docs/Preview",
  { args: { file: Schema.String, locale: Schema.Literals(["en", "fr"]) } },
  (node: HTMLElement, { file, locale }) =>
    Effect.gen(function* () {
      const module = yield* Effect.tryPromise(previews[file]!);
      const mount =
        "mountPreview" in module
          ? module.mountPreview({ locale })
          : makeHtmlPreviewMount(module.Preview, { locale });
      const close = yield* Effect.tryPromise((signal) => mount(node, signal));
      yield* Effect.addFinalizer(() => Effect.sync(close));
      return yield* Effect.never;
    }).pipe(
      Effect.scoped,
      Effect.catch(() =>
        Effect.sync(() => {
          node.textContent = m.component_docs_load_failed();
        }),
      ),
      Effect.as(Component.noop),
    ),
);
const Docs = createDocs({ href: (path, locale) => localizeHref(path, { locale }) });
export const DocsPage = <M>(
  h: Html.H<M>,
  request: NonNullable<ReturnType<typeof docsRequest>>,
  initialData: typeof DocsDocument.success.Type,
  platform: string,
  messages: {
    Navigate: (event: { href: string }) => M;
    PlatformSelected: (event: { platform: string }) => M;
  },
) => {
  const { locale } = request;
  const { page } = initialData;
  const path = page?.itemExamples?.platforms.find((p) => p.value === "html")?.previewFile;
  const file = path && `/${path}`;
  const sections = {
    start: m.docs_section_start(),
    integration: m.docs_section_integration(),
    frontend: m.docs_section_frontend(),
    components: m.docs_section_components(),
    backend: m.docs_section_backend(),
    administration: m.docs_section_administration(),
    operations: m.docs_section_operations(),
    reference: m.docs_section_reference(),
  };
  const order = Object.keys(sections);
  const compare = new Intl.Collator(locale, { sensitivity: "base" }).compare;
  const links = [...initialData.links].sort((a, b) =>
    a.section === b.section
      ? a.section === "components"
        ? compare(a.title, b.title)
        : 0
      : order.indexOf(a.section) - order.indexOf(b.section),
  );
  return Docs(h, {
    props: {
      ...request,
      initialData: { ...initialData, links },
      messages: { sections },
      layout: {
        brand: {
          href: localizeHref("/"),
          label: "Krakstack",
          subtitle: m.docs_brand_subtitle(),
        },
        repository: {
          href: "https://github.com/krakcons/krakstack-auth",
          label: "GitHub",
        },
      },
    },
    onEmit: { Selected: messages.Navigate },
    slots: {
      headerActions: Preferences(h, {}),
      markdown:
        page &&
        MarkdownContent(h, {
          key: `${locale}/${page.slug}`,
          props: {
            locale,
            document: page.document.replace(/"url":"\/docs(?=[/"?#])/g, `"url":"/${locale}/docs`),
            codeBlocks: page.codeBlocks,
            headingIds: page.headings.map(({ id }) => id),
            tabs: file
              ? {
                  platform,
                  previewLabel: m.component_docs_preview(),
                  platformLabel: m.component_docs_platform(),
                }
              : undefined,
          },
          onEmit: {
            PlatformSelected: messages.PlatformSelected,
            InstallationSelected: () => undefined,
          },
          slots: {
            preview:
              file && previews[file]
                ? h.div
                    .key(file)
                    .attr("data-live-preview", "")
                    .class("not-prose rounded-lg border p-8 text-sm")
                    .onMount(Preview({ file, locale }))
                : null,
          },
        }),
    },
  });
};
