/** Where visitors reach the team until the product launches. */
export const contactEmail = "hello@marvetta.com";

/** Canonical origin, for `og:url` and the canonical link. */
export const siteUrl = "https://marvetta.com";

export function mailtoHref(email: string) {
  return `mailto:${email}`;
}
