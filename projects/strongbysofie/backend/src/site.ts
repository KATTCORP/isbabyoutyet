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

/**
 * The branch Strong by Sofie's live preview is deployed from. The
 * `strongbysofie-live-preview` workflow keeps it at `main` plus one commit;
 * it names the branch itself, so change both together.
 */
export const LIVE_PREVIEW_BRANCH = "preview/strongbysofie";

/**
 * The address the live preview is built for, the way production is built for
 * `PRODUCTION_SITE_URL`. The domain is pinned to {@link LIVE_PREVIEW_BRANCH} in
 * the Vercel project, and that branch's own `vercel.app` URL redirects here.
 */
export const LIVE_PREVIEW_SITE_URL = "https://test.strongbysofie.se";
