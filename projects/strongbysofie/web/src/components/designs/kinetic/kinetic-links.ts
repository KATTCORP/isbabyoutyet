import { CONTACT_EMAIL } from "@/lib/site";

/** In-page anchors and outbound links the kinetic design shares between sections. */
export const ROUND_IDS = {
  about: "om-sofie",
  contact: "kontakt",
  courses: "kurser",
  faq: "fragor",
  training: "traningen",
  venue: "platsen",
} as const satisfies Record<string, string>;

export type RoundId = (typeof ROUND_IDS)[keyof typeof ROUND_IDS];

export const MAILTO_HREF = `mailto:${CONTACT_EMAIL}`;

export function anchorHref(id: string) {
  return `#${id}`;
}

/** Booking is wired later; until then each open course links to its own anchor. */
export function bookHref(slug: string) {
  return `#book-${slug}`;
}

/** The page wrapper's id, for "back to top" links. */
export const TOP_ID = "topp";
