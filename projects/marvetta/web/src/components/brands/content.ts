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

/** Short weekday names, Monday first. */
export const weekdays = [
  () => m.day_mon(),
  () => m.day_tue(),
  () => m.day_wed(),
  () => m.day_thu(),
  () => m.day_fri(),
  () => m.day_sat(),
  () => m.day_sun(),
] as const satisfies ReadonlyArray<() => string>;

/** A made-up class from the example week some brands show. */
export type SampleSession = {
  /** Spots in the class; `null` for one-to-one sessions. */
  capacity: number | null;
  /** A first name; names are the same in every language. */
  coach: string;
  /** Index into `weekdays`. */
  day: number;
  id: "bells" | "mums" | "pt" | "run" | "yoga";
  /** In kronor. */
  price: number;
  /** Spots left; `null` for one-to-one sessions. */
  spots: number | null;
  /** 24-hour clock, the same in both locales. */
  time: string;
  title: () => string;
};

/**
 * The example week: five independent coaches, each with their own kind of
 * class, booked the same way. Marvetta is the platform under all of them,
 * so every brand shows it on a schedule, not on one coach's page.
 */
export const sampleSessions = [
  {
    capacity: 20,
    coach: "Jonas",
    day: 0,
    id: "run",
    price: 120,
    spots: 8,
    time: "07:00",
    title: () => m.sample_run_title(),
  },
  {
    capacity: 12,
    coach: "Nina",
    day: 1,
    id: "mums",
    price: 180,
    spots: 3,
    time: "10:00",
    title: () => m.sample_mums_title(),
  },
  {
    capacity: 14,
    coach: "Amira",
    day: 2,
    id: "yoga",
    price: 200,
    spots: 0,
    time: "18:30",
    title: () => m.sample_yoga_title(),
  },
  {
    capacity: 10,
    coach: "Leo",
    day: 3,
    id: "bells",
    price: 160,
    spots: 5,
    time: "17:30",
    title: () => m.sample_bells_title(),
  },
  {
    capacity: null,
    coach: "Elin",
    day: 5,
    id: "pt",
    price: 650,
    spots: null,
    time: "09:00",
    title: () => m.sample_pt_title(),
  },
] as const satisfies ReadonlyArray<SampleSession>;

export function sessionPrice(session: SampleSession) {
  return m.sample_price({ price: String(session.price) });
}

export function sessionCoach(session: SampleSession) {
  return m.sample_with_coach({ name: session.coach });
}

export function sessionDay(session: SampleSession) {
  return weekdays[session.day]?.() ?? "";
}

/** "3 spots left", "Full, join the waitlist", or "One to one". */
export function sessionAvailability(session: SampleSession) {
  if (session.spots === null) {
    return m.sample_one_to_one();
  }
  return session.spots === 0 ? m.sample_full() : m.sample_spots({ count: session.spots });
}

/** `01`, `02`, … for numbered lists. */
export function ordinal(index: number) {
  return String(index + 1).padStart(2, "0");
}
