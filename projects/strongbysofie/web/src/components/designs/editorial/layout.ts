import { CONTACT_EMAIL } from "@/lib/site";

/** Page gutters shared by every spread, so the 12-column grid lines up. */
export const wrap = "mx-auto w-full max-w-[90rem] px-5 sm:px-8 lg:px-12";

/** "01", "02": magazine numbering. */
export function issueNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}

export function mailtoContact() {
  return `mailto:${CONTACT_EMAIL}`;
}
