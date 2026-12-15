import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Every brand's coming-soon view takes the same props. */
export type BrandViewProps = {
  contactEmail: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
};

export type SellingPoint = {
  body: () => string;
  title: () => string;
};

/** The three selling points, in the order every brand shows them. */
export const points = [
  { body: () => m.point_studio_body(), title: () => m.point_studio_title() },
  { body: () => m.point_payments_body(), title: () => m.point_payments_title() },
  { body: () => m.point_offerings_body(), title: () => m.point_offerings_title() },
] as const satisfies ReadonlyArray<SellingPoint>;

/** A made-up session on the example studio page some brands show. */
export type SampleSession = {
  id: "mums" | "pt" | "women";
  length: () => string;
  /** In kronor. */
  price: number;
  /** Spots left; `null` for one-to-one sessions. */
  spots: number | null;
  time: () => string;
  title: () => string;
};

/**
 * The example studio: the first customer's kind of week (a Muay Thai coach
 * in Stockholm with classes for new mums and for women), so each brand shows
 * what a coach's booking page would look like wearing it.
 */
export const sampleSessions = [
  {
    id: "mums",
    length: () => m.sample_mums_length(),
    price: 180,
    spots: 4,
    time: () => m.sample_mums_time(),
    title: () => m.sample_mums_title(),
  },
  {
    id: "women",
    length: () => m.sample_women_length(),
    price: 200,
    spots: 9,
    time: () => m.sample_women_time(),
    title: () => m.sample_women_title(),
  },
  {
    id: "pt",
    length: () => m.sample_pt_length(),
    price: 650,
    spots: null,
    time: () => m.sample_pt_time(),
    title: () => m.sample_pt_title(),
  },
] as const satisfies ReadonlyArray<SampleSession>;

export function sessionPrice(session: SampleSession) {
  return m.sample_price({ price: String(session.price) });
}

/** "4 spots left", or the session length for one-to-one sessions. */
export function sessionAvailability(session: SampleSession) {
  return session.spots === null ? session.length() : m.sample_spots({ count: session.spots });
}

/** `01`, `02`, … for numbered lists. */
export function ordinal(index: number) {
  return String(index + 1).padStart(2, "0");
}
