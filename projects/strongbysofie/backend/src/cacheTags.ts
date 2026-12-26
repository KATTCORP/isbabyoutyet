/**
 * What the web app's CDN shares is tagged, and a write that changes it
 * purges the tag (`convex/cdnPurge.ts`, through `@workspace/cdn-purge`).
 */

/** Names this app in the purge token, so it is never another app's. */
export const CDN_PURGE_APP = "strongbysofie";

/**
 * Every shared response that shows a course: the home page, the booking
 * pages, their old-address redirects, the calendar files and the sitemap.
 * Any write to a course that isn't a draft purges it. One tag rather than one per
 * course: the home page lists every course, so each such write drops it
 * anyway, and the other pages are a handful.
 */
export const COURSES_CACHE_TAG = "courses";
