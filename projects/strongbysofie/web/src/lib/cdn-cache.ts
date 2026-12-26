/**
 * How every server response is cached, in one place (the README's "Caching"
 * section has the table):
 *
 * 1. **Private unless shared.** A response is `private, no-store` unless its
 *    path is one {@link sharedCacheFor} names and it is the successful read
 *    every visitor sharing its cache key gets. The one exception is the admin
 *    calendar feed's own `private, max-age=…`, which it keeps.
 * 2. **Shared per locale.** The course pages render in the visitor's
 *    language, so Vercel's CDN keeps one copy per locale: keyed by the
 *    locale cookie (`locale-cache-key.ts`) or, without one, by
 *    `Accept-Language`. A page whose address names a language (`?lang=en`)
 *    is the same for all of them, though the CDN still keeps a copy per
 *    cookie key. A signed-in render is never shared (its HTML carries the
 *    visitor's Convex token).
 * 3. **Until it changes.** Course pages and the sitemap are tagged
 *    `courses`, which a write to a public course, or a booking that fills a day or frees a full
 *    one's place, purges (`backend/convex/cdnPurge.ts`); other counts of
 *    places left purge nothing, so the pages read them live after the first
 *    load. A stale copy is served for ten minutes at most. The
 *    share images (`/og/...`) are kept for good instead: their address is a
 *    checksum of what they show, so a purged page names a new one. A deploy
 *    starts an empty cache.
 *
 * Static files (`/assets`, `/photos`, …) never reach this: Vercel serves
 * them, with the headers `vite.config.ts` gives them.
 */
import { COURSES_CACHE_TAG } from "@strongbysofie/backend/src/cacheTags";

import { addressLocale } from "@/lib/address-locale";
import { LOCALE_KEYED_PATHS } from "@/lib/locale-cache-key";
import { hasSessionCookie } from "@/lib/session-cookie";
import { baseLocale, extractLocaleFromHeader, isLocale } from "@/paraglide/runtime";

const FIVE_MINUTES_SECONDS = 300;
const TEN_MINUTES_SECONDS = 600;
const ONE_DAY_SECONDS = 86_400;
/** The longest Vercel's CDN keeps anything. */
const ONE_YEAR_SECONDS = 31_536_000;

const PRIVATE = "private, no-store";
/** The CDN holds the copy; a browser asks for it every time, so a deploy or a purge shows at once. */
const BROWSER_REVALIDATES = "public, max-age=0, must-revalidate";
/** An address whose content never changes. */
const BROWSER_KEEPS_FOR_GOOD = `public, max-age=${ONE_YEAR_SECONDS}, immutable`;
/**
 * Never kept by a browser: a slug can be renamed back, and a redirect a
 * browser kept from it would then loop. The CDN's copy is purged instead.
 */
const BROWSER_NEVER_KEEPS = "no-store";

const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 307, 308]);

/** How the CDN shares a response. */
export type SharedCache = {
  /**
   * What is at the address never changes (it names a checksum of it), so
   * browsers keep it for good too. Otherwise they ask the CDN every time.
   */
  immutable: boolean;
  /** Seconds the CDN serves its copy without asking the server. */
  maxAgeSeconds: number;
  /**
   * Who gets the same copy: `everyone`, or every visitor with the same
   * locale (`language`).
   */
  sameFor: "everyone" | "language";
  /** Seconds more the CDN may serve its copy while it renders a new one. */
  staleSeconds: number;
  /** Purging any of these drops the copy early. */
  tags: ReadonlyArray<string>;
};

/**
 * The home page, the booking pages, a course's calendar file and Google
 * Calendar links, and their old addresses' redirects. Purged when a public
 * course changes or a day of one fills up or gets a place back; otherwise
 * fresh for five minutes, then served while a new render is made for ten
 * minutes at most. So a copy that nothing purged (a round that ended at
 * midnight, a count of places left) is a quarter of an hour old at most:
 * the share image it names, the calendar entries, which nothing corrects
 * after they load. The places left in the HTML are corrected by the page's
 * live query right after it loads.
 */
const COURSE_PAGES = {
  immutable: false,
  maxAgeSeconds: FIVE_MINUTES_SECONDS,
  sameFor: "language",
  staleSeconds: TEN_MINUTES_SECONDS,
  tags: [COURSES_CACHE_TAG],
} as const satisfies SharedCache;

/** The sitemap lists the courses, the same for everyone: as fresh as their pages. */
const COURSE_SITEMAP = { ...COURSE_PAGES, sameFor: "everyone" } as const satisfies SharedCache;

/**
 * The share images, `/og/home/<version>` and `/og/course/<slug>/<version>`:
 * the version is a checksum of what the image shows and the build that drew
 * it, so the copy is good forever, for everyone (the language is in the
 * address too). Never purged: a changed course gets a new address, which
 * the purged pages name. Their redirects to the current version are not
 * shared at all (`isShareable`), so they are always the current one.
 */
const SHARE_IMAGES = {
  immutable: true,
  maxAgeSeconds: ONE_YEAR_SECONDS,
  sameFor: "everyone",
  staleSeconds: 0,
  tags: [],
} as const satisfies SharedCache;

const SHARE_IMAGE_PATH = /^\/og\/(?:home\/[^/]+|course\/[^/]+\/[^/]+)$/;

/**
 * Made from the site's address alone, which only a deploy changes, and a
 * deploy starts an empty cache. Rendered again once a day in the
 * background anyway, so a bad copy can't stay.
 */
const UNTIL_DEPLOY = {
  immutable: false,
  maxAgeSeconds: ONE_DAY_SECONDS,
  sameFor: "everyone",
  staleSeconds: ONE_YEAR_SECONDS,
  tags: [],
} as const satisfies SharedCache;

const LOCALE_KEYED = new RegExp(LOCALE_KEYED_PATHS);

/**
 * How the CDN may share what `pathname` answers, or `null` for never
 * (`/admin`, `/auth`, `/booking/<token>`, `/api`, server functions, …).
 *
 * @internal Exported for tests.
 */
export function sharedCacheFor(pathname: string): SharedCache | null {
  if (LOCALE_KEYED.test(pathname)) {
    return COURSE_PAGES;
  }
  if (SHARE_IMAGE_PATH.test(pathname)) {
    return SHARE_IMAGES;
  }
  if (pathname === "/sitemap.xml") {
    return COURSE_SITEMAP;
  }
  if (pathname === "/robots.txt") {
    return UNTIL_DEPLOY;
  }
  return null;
}

export type CdnCacheOptions = {
  /** `takeLocaleCacheKey(request).locale`. */
  keyedLocale: string | null;
  /** Locale the response was rendered in. */
  locale: string;
  /** The request without the cache-key param. */
  request: Request;
};

/** A route that sets `private` or `no-store` itself (`/booking/<token>`) is never shared. */
function asksToStayPrivate(response: Response) {
  return /\b(?:private|no-store)\b/.test(response.headers.get("cache-control") ?? "");
}

/** The paths whose route may set its own `private, max-age=…`. */
const OWN_PRIVATE_CACHE_PATH = /^\/calendar\/admin\/[^/]+\.ics$/;

/**
 * The admin calendar feed's own `private, max-age=…` (a calendar app may
 * keep it for minutes), or `null`. Only for {@link OWN_PRIVATE_CACHE_PATH},
 * so no other personal page can be kept by a browser by mistake; never
 * with `no-store`, and never anything the CDN could keep.
 */
function ownPrivateCache(response: Response, pathname: string) {
  const cacheControl = response.headers.get("cache-control") ?? "";
  return OWN_PRIVATE_CACHE_PATH.test(pathname) &&
    /^private\b/.test(cacheControl) &&
    !/\bno-store\b/.test(cacheControl)
    ? cacheControl
    : null;
}

/**
 * Whether every request sharing this one's cache key gets this response:
 * a successful read (or a course's redirect), nobody's own, rendered in
 * the locale its key stands for.
 */
function isShareable(response: Response, opts: CdnCacheOptions & { cache: SharedCache }) {
  const request = opts.request;
  const read = request.method === "GET" || request.method === "HEAD";
  const answer =
    response.status === 200 ||
    (opts.cache.sameFor === "language" && REDIRECT_STATUSES.has(response.status));
  if (
    !read ||
    !answer ||
    response.headers.has("set-cookie") ||
    asksToStayPrivate(response) ||
    hasSessionCookie(request.headers.get("cookie"))
  ) {
    return false;
  }
  if (opts.cache.sameFor === "everyone") {
    return true;
  }
  const asked = addressLocale(new URL(request.url));
  if (asked !== null) {
    // Whatever the cookie or header says. Not under the never-shared key
    // (`UNKNOWN_LOCALE_CACHE_KEY`), which signed-in visitors read too.
    return asked === opts.locale && (opts.keyedLocale === null || isLocale(opts.keyedLocale));
  }
  // Keyed by the locale cookie, it must have rendered that locale; keyed on
  // `Accept-Language`, what that header alone picks (Paraglide's own reading,
  // the one the page renders by), so a cookie the CDN routes did not see can
  // never leak into the shared copy.
  const keyLocale = opts.keyedLocale ?? extractLocaleFromHeader(request) ?? baseLocale;
  return keyLocale === opts.locale;
}

/** What Paraglide's middleware makes every response vary on, whatever decided its language. */
const PARAGLIDE_VARY: ReadonlySet<string> = new Set(["cookie", "accept-language"]);

/**
 * A shared response's `vary`, with {@link PARAGLIDE_VARY} replaced by what
 * its copy depends on: never `Cookie` (the cache key already covers the
 * cookies that matter), and `Accept-Language` only when the copy is keyed on
 * it, or the CDN would keep one per header for the same page.
 */
function sharedVary(vary: string | null, opts: { keyedOnLanguageHeader: boolean }) {
  const fields = (vary ?? "")
    .split(",")
    .map((field) => field.trim())
    .filter((field) => field !== "" && !PARAGLIDE_VARY.has(field.toLowerCase()));
  return [...fields, ...(opts.keyedOnLanguageHeader ? ["Accept-Language"] : [])].join(", ");
}

/**
 * The last word on every server response (`server.ts`, after Paraglide,
 * which adds `Vary: Cookie, Accept-Language`: Vercel's CDN caches nothing
 * that varies on `Cookie`). A shared response gets the browser's and the CDN's headers and
 * its tags; everything else `private, no-store`.
 */
export function finishCaching(response: Response, opts: CdnCacheOptions) {
  const finished = new Response(response.body, response);
  const pathname = new URL(opts.request.url).pathname;
  const cache = sharedCacheFor(pathname);
  if (cache === null || !isShareable(response, { ...opts, cache })) {
    finished.headers.set("Cache-Control", ownPrivateCache(response, pathname) ?? PRIVATE);
    finished.headers.delete("Vercel-CDN-Cache-Control");
    finished.headers.delete("Vercel-Cache-Tag");
    return finished;
  }
  const redirect = REDIRECT_STATUSES.has(response.status);
  finished.headers.set(
    "Cache-Control",
    redirect ? BROWSER_NEVER_KEEPS : cache.immutable ? BROWSER_KEEPS_FOR_GOOD : BROWSER_REVALIDATES,
  );
  finished.headers.set(
    "Vercel-CDN-Cache-Control",
    `public, s-maxage=${cache.maxAgeSeconds}, stale-while-revalidate=${cache.staleSeconds}`,
  );
  if (cache.tags.length > 0) {
    finished.headers.set("Vercel-Cache-Tag", cache.tags.join(","));
  }
  const vary = sharedVary(finished.headers.get("vary"), {
    keyedOnLanguageHeader:
      cache.sameFor === "language" &&
      opts.keyedLocale === null &&
      addressLocale(new URL(opts.request.url)) === null,
  });
  if (vary === "") {
    finished.headers.delete("Vary");
  } else {
    finished.headers.set("Vary", vary);
  }
  return finished;
}
