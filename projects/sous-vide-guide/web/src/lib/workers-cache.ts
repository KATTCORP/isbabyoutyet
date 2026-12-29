/** Browsers ask again on every load, so a new deploy shows up immediately. */
const BROWSER_CACHE_CONTROL = "public, max-age=0, must-revalidate";

/**
 * Cloudflare keeps a page for a day, then serves it while it renders a new
 * one. The Worker's version is part of the cache key, so a deploy starts with an
 * empty cache and never serves an older deploy's page.
 */
const EDGE_CACHE_CONTROL = "max-age=86400, stale-while-revalidate=604800";

/**
 * Everything but the URL that a page depends on:
 *
 * - `Host`: only `*.workers.dev` pages say `noindex` (`workers-dev.ts`), and
 *   the host is not part of Cloudflare's cache key.
 * - `Accept-Language` and `Cookie`: the language. The cookie wins over the
 *   header, so both must match. The app sets no other cookie.
 */
const PAGE_VARY = "Host, Accept-Language, Cookie";

/**
 * Lets Cloudflare's Workers Cache (`cache` in `alchemy.run.ts`) share pages, and
 * nothing else. The rest must say `no-store`: the cache also keeps answers
 * without a `Cache-Control`, a 404 for three minutes.
 */
export function withWorkersCache(response: Response, request: Request) {
  const cached = new Response(response.body, response);
  const isPage =
    (request.method === "GET" || request.method === "HEAD") &&
    response.status === 200 &&
    (response.headers.get("content-type")?.includes("text/html") ?? false);
  if (isPage) {
    cached.headers.set("Cache-Control", BROWSER_CACHE_CONTROL);
    cached.headers.set("Cloudflare-CDN-Cache-Control", EDGE_CACHE_CONTROL);
    cached.headers.set("Vary", PAGE_VARY);
  } else {
    cached.headers.set("Cache-Control", "private, no-store");
  }
  return cached;
}
