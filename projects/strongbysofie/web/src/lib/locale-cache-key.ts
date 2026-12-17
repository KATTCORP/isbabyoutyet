/**
 * Vercel's CDN refuses to cache a response that varies on `Cookie`, yet the
 * locale cookie decides which language a page renders in. The CDN routes
 * from {@link localeCacheKeyRoutes} copy that cookie into a query param, which
 * is part of the cache key, and {@link takeLocaleCacheKey} strips it again
 * before the app sees the URL.
 *
 * No `@/` imports: `vite.config.ts` loads this module to emit the routes.
 */

const LOCALE_CACHE_KEY_PARAM = "__locale";

/** Key for a signed-in visitor, or a locale cookie holding anything but a locale; never cached. */
const UNKNOWN_LOCALE_CACHE_KEY = "_";

function escapeRegExp(value: string) {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/**
 * Every path the CDN shares per locale (`cdn-cache.ts`): the home page, a
 * course's booking page, and its calendar file and Google Calendar links
 * (in the visitor's language unless `?lang=` says otherwise). One capture
 * group, the path, which the routes keep.
 */
export const LOCALE_KEYED_PATHS = String.raw`^(/|/book/[^/]+|/calendar/[^/]+\.ics|/calendar/[^/]+/google/[^/]+)$`;

/**
 * A Build Output API `has` / `missing` condition: the locale cookie holds
 * exactly one locale.
 *
 * @internal Exported for tests.
 */
export type LocaleCookieMatch = { key: string; type: "cookie"; value: string };

/**
 * A Build Output API `has` / `missing` condition on a request header.
 *
 * @internal Exported for tests.
 */
export type SessionCookieMatch = { key: "cookie"; type: "header"; value: string };

/**
 * A `Cookie` header with a Better Auth cookie (`session-cookie.ts`): a
 * signed-in visitor, whose render is never shared.
 */
const SESSION_COOKIE_HEADER = {
  key: "cookie",
  type: "header",
  value: String.raw`.*better-auth\..*`,
} as const satisfies SessionCookieMatch;

type LocaleCacheKeyRoutesOptions = {
  cookieName: string;
  locales: ReadonlyArray<string>;
};

/**
 * Build Output API routes that rewrite a {@link LOCALE_KEYED_PATHS} path to
 * a cache key of its own: per locale when the locale cookie holds one, and
 * the never-shared key for a signed-in visitor (so they never get the copy
 * stored for anonymous ones) or a cookie holding anything else. They run
 * before the filesystem phase and match nothing else, so assets and other
 * paths are untouched. `check` sends the rewritten request on through the
 * filesystem phase to the server function.
 *
 * After a `check` rewrite misses the filesystem, Vercel keeps matching the
 * routes that follow, and a later `dest` param overwrites an earlier one, so
 * at most one of these routes may match any request: each names what the
 * others have in `missing`.
 *
 * @internal Consumed by `vite.config.ts`, which `knip --production` does not trace.
 */
export function localeCacheKeyRoutes(opts: LocaleCacheKeyRoutesOptions) {
  const localeCookies = opts.locales.map((locale) => ({
    locale,
    match: {
      key: opts.cookieName,
      type: "cookie",
      value: `^${escapeRegExp(locale)}$`,
    } satisfies LocaleCookieMatch,
  }));
  return [
    {
      check: true,
      dest: `$1?${LOCALE_CACHE_KEY_PARAM}=${UNKNOWN_LOCALE_CACHE_KEY}`,
      has: [SESSION_COOKIE_HEADER],
      src: LOCALE_KEYED_PATHS,
    },
    ...localeCookies.map((cookie) => ({
      check: true,
      dest: `$1?${LOCALE_CACHE_KEY_PARAM}=${encodeURIComponent(cookie.locale)}`,
      has: [cookie.match],
      missing: [SESSION_COOKIE_HEADER],
      src: LOCALE_KEYED_PATHS,
    })),
    {
      check: true,
      dest: `$1?${LOCALE_CACHE_KEY_PARAM}=${UNKNOWN_LOCALE_CACHE_KEY}`,
      has: [{ key: opts.cookieName, type: "cookie" }],
      missing: [SESSION_COOKIE_HEADER, ...localeCookies.map((cookie) => cookie.match)],
      src: LOCALE_KEYED_PATHS,
    },
  ];
}

export type LocaleCacheKey = {
  /** The locale the CDN keyed the request under, or `null` when it is keyed on `Accept-Language`. */
  locale: string | null;
  /** The request without the cache-key param. */
  request: Request;
};

/** Splits the cache-key param off a request. */
export function takeLocaleCacheKey(request: Request): LocaleCacheKey {
  const url = new URL(request.url);
  const locale = url.searchParams.get(LOCALE_CACHE_KEY_PARAM);
  if (locale === null) {
    return { locale, request };
  }
  url.searchParams.delete(LOCALE_CACHE_KEY_PARAM);
  return { locale, request: new Request(url, request) };
}
