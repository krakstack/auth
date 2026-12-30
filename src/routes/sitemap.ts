import { Docs } from "@krak-stack/registry/docs";
import { Effect } from "effect";
import { HttpServerResponse } from "effect/http";

const origin = "https://auth.krakstack.net";

const escapeXml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const sitemapResponse = Effect.gen(function* () {
  const pages = yield* Docs.use((docs) => docs.navigation("en"));
  const paths = ["/", ...pages.map((page) => page.path)];
  const urls = paths.flatMap((path) =>
    (["en", "fr"] as const).map((locale) => {
      const location = `${origin}/${locale}${path}`;
      return `  <url>
    <loc>${escapeXml(location)}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(`${origin}/en${path}`)}" />
    <xhtml:link rel="alternate" hreflang="fr" href="${escapeXml(`${origin}/fr${path}`)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${origin}/en${path}`)}" />
  </url>`;
    }),
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>`;
  return HttpServerResponse.text(xml, {
    contentType: "application/xml; charset=utf-8",
    headers: { "cache-control": "public, max-age=3600" },
  });
});
