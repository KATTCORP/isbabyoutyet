/**
 * The address Sofie's site lives at. Production is built for exactly this
 * one: canonical links, the sitemap, share images, sign-in and the links in
 * emails all use it. It is written here rather than read from Vercel, whose
 * own idea of "the production domain" changes when a domain is added.
 */
export const PRODUCTION_SITE_URL = "https://strongbysofie.se";

/**
 * Other hosts that reach the production site. A request to one of them is
 * redirected to the same path on `PRODUCTION_SITE_URL`, so nobody signs in or
 * books on an address the site wasn't built for.
 */
export const REDIRECTED_HOSTS: ReadonlyArray<string> = [
  "strongbysofie.katt.dev",
  "www.strongbysofie.se",
];
