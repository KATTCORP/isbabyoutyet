/**
 * The coming-soon page's waitlist: pure rules shared by the `waitlist.join`
 * mutation and the web form's limits.
 */

/** Who is joining: a coach who'd run a studio, or someone who trains with one. */
export const WAITLIST_ROLES = ["coach", "client"] as const;

export type WaitlistRole = (typeof WAITLIST_ROLES)[number];

export type WaitlistField = "city" | "email";

export const WAITLIST_LIMITS = {
  city: 120,
  email: 254,
} as const satisfies Record<WaitlistField, number>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type WaitlistInput = {
  city: string;
  email: string;
  /** The honeypot field: hidden from people, so only a bot fills it in. */
  website: string;
};

export type WaitlistEntry = Omit<WaitlistInput, "website">;

export type NormalizedWaitlistEntry =
  | { entry: WaitlistEntry; kind: "ok" }
  | { kind: "bot" }
  | { field: WaitlistField; kind: "invalid" };

/** Trims and lowercases an email, so `Ada@Example.com ` and `ada@example.com` are one row. */
export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/**
 * Trims the city (collapsing runs of spaces) and normalizes the email, then
 * checks lengths and the email's shape. A filled-in honeypot is a bot: the
 * caller pretends it worked and stores nothing.
 */
export function normalizeWaitlistEntry(input: WaitlistInput): NormalizedWaitlistEntry {
  if (input.website.trim() !== "") {
    return { kind: "bot" };
  }
  const entry: WaitlistEntry = {
    city: input.city.trim().replaceAll(/\s+/g, " "),
    email: normalizeEmail(input.email),
  };
  if (entry.email.length > WAITLIST_LIMITS.email || !EMAIL_PATTERN.test(entry.email)) {
    return { field: "email", kind: "invalid" };
  }
  if (entry.city === "" || entry.city.length > WAITLIST_LIMITS.city) {
    return { field: "city", kind: "invalid" };
  }
  return { entry, kind: "ok" };
}
