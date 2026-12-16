/**
 * `sitemap.xml`: while gated only `/`; then the marketing pages, every help article and each studio's
 * page at its current handle (studios still on a placeholder id are
 * `noindex`, so they're left out).
 */
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexHttpClient } from "convex/browser";

import { HELP_ARTICLES } from "@/content/help";
import { siteUrl } from "@/lib/site";

/**
 * Every marketing page's path, in the order the sitemap lists them.
 *
 * @internal exported for tests
 */
export const MARKETING_PATHS = [
  "/",
  "/features",
  "/pricing",
  "/demo",
  "/faq",
  "/help",
  "/about",
  "/contact",
  "/invite",
  "/terms",
  "/privacy",
] as const;

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * The sitemap's XML for the marketing pages, help articles and `handles`.
 *
 * @internal exported for tests
 */
export function sitemapXml(handles: ReadonlyArray<string>): string {
  return urlsetXml([
    ...MARKETING_PATHS,
    ...HELP_ARTICLES.map((article) => `/help/${article.slug}`),
    ...handles.map((handle) => `/${handle}`),
  ]);
}

function urlsetXml(paths: ReadonlyArray<string>): string {
  const urls = paths
    .map((path) => `  <url><loc>${escapeXml(`${siteUrl}${path === "/" ? "" : path}`)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/**
 * The response for `GET /sitemap.xml`. Without the studio list (the backend
 * is down) it still lists the marketing pages.
 *
 * @internal exported for tests
 */
export async function sitemapResponse(
  readHandles: () => Promise<ReadonlyArray<string>>,
): Promise<Response> {
  const handles = await readHandles().catch(() => []);
  return xmlResponse(sitemapXml(handles));
}

function xmlResponse(xml: string) {
  return new Response(xml, {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}

/**
 * `GET /sitemap.xml`. While the launch gate is up, only the front page:
 * nothing else is open to search engines. Otherwise reads the studios'
 * handles from Convex, then {@link sitemapResponse}.
 */
export async function serveSitemap(opts: { gated: boolean }): Promise<Response> {
  if (opts.gated) {
    return xmlResponse(urlsetXml(["/"]));
  }
  return await sitemapResponse(
    async () =>
      await new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL).query(
        api.publicStudio.sitemapHandles,
        {},
      ),
  );
}
