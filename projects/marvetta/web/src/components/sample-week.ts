import { m } from "@/paraglide/messages";

/** Short weekday names, Monday first. */
const weekdays = [
  () => m.day_mon(),
  () => m.day_tue(),
  () => m.day_wed(),
  () => m.day_thu(),
  () => m.day_fri(),
  () => m.day_sat(),
  () => m.day_sun(),
] as const satisfies ReadonlyArray<() => string>;

/** A made-up class from the example week on the splits board. */
type SampleSession = {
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
 * so the page shows it as a schedule, not as one coach's page.
 */
export const sampleSessions = [
  {
    coach: "Jonas",
    day: 0,
    id: "run",
    price: 120,
    spots: 8,
    time: "07:00",
    title: () => m.sample_run_title(),
  },
  {
    coach: "Nina",
    day: 1,
    id: "mums",
    price: 180,
    spots: 3,
    time: "10:00",
    title: () => m.sample_mums_title(),
  },
  {
    coach: "Amira",
    day: 2,
    id: "yoga",
    price: 200,
    spots: 0,
    time: "18:30",
    title: () => m.sample_yoga_title(),
  },
  {
    coach: "Leo",
    day: 3,
    id: "bells",
    price: 160,
    spots: 5,
    time: "17:30",
    title: () => m.sample_bells_title(),
  },
  {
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
