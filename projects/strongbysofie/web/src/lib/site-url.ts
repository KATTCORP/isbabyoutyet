/**
 * This deployment's own address, without a trailing slash: the production
 * domain, or a preview's URL. Canonical links, share images and the sitemap
 * need whole URLs.
 */
export function siteOrigin() {
  return import.meta.env.VITE_SITE_URL.replace(/\/$/, "");
}

/** A whole URL for a path on the site, e.g. `absoluteUrl("/photos/og.jpg", origin)`. */
export function absoluteUrl(path: string, origin: string) {
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/** A course's page, where it is booked. */
export function bookPath(slug: string) {
  return `/book/${encodeURIComponent(slug)}`;
}
