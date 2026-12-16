/** Where visitors reach the team until the product launches. */
export const contactEmail = "hello@marvetta.com";

/** Canonical origin, for `og:url` and the canonical link. */
export const siteUrl = "https://marvetta.com";

export function mailtoHref(email: string) {
  return `mailto:${email}`;
}

/** The host a studio's page lives on, for showing its address. */
export const siteHost = "marvetta.com";

/** A studio page's path on this deployment (`/kraftmuaythai`, `/c-k7m2qp`). */
export function studioPagePath(slug: string) {
  return `/${slug}`;
}

/** A studio page's address as coaches share it (`marvetta.com/kraftmuaythai`). */
export function studioPageAddress(slug: string) {
  return `${siteHost}/${slug}`;
}

/**
 * This deployment's origin (`http://localhost:3003`, a preview, or
 * marvetta.com), for links people keep, like a booking link.
 */
export function appOrigin(): string {
  const origin: string | undefined = import.meta.env.VITE_SITE_URL;
  return origin || siteUrl;
}

/** The company behind Marvetta, for the footer and legal pages. */
export const companyName = "KATTCORP AB";
