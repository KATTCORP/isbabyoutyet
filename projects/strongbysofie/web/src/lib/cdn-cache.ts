import { mapAcceptLanguage } from "@/lib/map-language-tag";
import { hasSessionCookie } from "@/lib/session-cookie";
import { baseLocale } from "@/paraglide/runtime";

/** Browsers revalidate every load, so a new deploy shows up immediately. */
const BROWSER_CACHE_CONTROL = "public, max-age=0, must-revalidate";

/**
 * Vercel keys its CDN cache per deployment, but courses come from Convex and
 * change without a deploy, so the edge treats a page as fresh for a minute
 * and then refreshes it in the background while it keeps serving the old one.
 */
const CDN_CACHE_CONTROL = "max-age=60, stale-while-revalidate=31536000";

export type CdnCacheOptions = {
  /** `takeLocaleCacheKey(request).locale`. */
  keyedLocale: string | null;
  /** Locale the page was rendered in. */
  locale: string;
  request: Request;
};

/** A route that sets `private` or `no-store` itself (`/admin`) is never shared. */
function isPrivate(response: Response) {
  return /\b(?:private|no-store)\b/.test(response.headers.get("cache-control") ?? "");
}

/**
 * Only the home page is shared. Its cache key follows the locale cookie
 * (`localeCacheKeyRoutes` routes `/` by it); any other path would be keyed on
 * `Accept-Language` alone, so a visitor who chose English could be served a
 * Swedish render. Those pages (booking form, booking page) are cheap and rare
 * enough to render every time.
 */
function isHomePage(request: Request) {
  return new URL(request.url).pathname === "/";
}

function isCacheableHtml(response: Response, request: Request) {
  return (
    (request.method === "GET" || request.method === "HEAD") &&
    isHomePage(request) &&
    response.status === 200 &&
    (response.headers.get("content-type")?.includes("text/html") ?? false) &&
    !isPrivate(response) &&
    // A signed-in render carries the visitor's Convex token in its HTML (the
    // router's dehydrated state), so it must never reach a shared cache.
    !hasSessionCookie(request.headers.get("cookie"))
  );
}

/**
 * Lets Vercel's CDN cache server-rendered HTML, but only when every request
 * sharing this one's cache key renders the same locale. Requests keyed by the
 * locale cookie must have rendered that locale. Requests keyed on
 * `Accept-Language` must have rendered what that header alone picks, so a
 * cookie the CDN routes did not see can never leak into the shared entry.
 */
export function withCdnCache(response: Response, opts: CdnCacheOptions) {
  if (!isCacheableHtml(response, opts.request)) {
    return response;
  }
  const keyLocale =
    opts.keyedLocale ??
    mapAcceptLanguage(opts.request.headers.get("accept-language")) ??
    baseLocale;
  if (keyLocale !== opts.locale) {
    return response;
  }
  const cached = new Response(response.body, response);
  cached.headers.set("Cache-Control", BROWSER_CACHE_CONTROL);
  cached.headers.set("Vercel-CDN-Cache-Control", CDN_CACHE_CONTROL);
  if (opts.keyedLocale === null) {
    cached.headers.append("Vary", "Accept-Language");
  }
  return cached;
}
