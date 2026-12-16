/**
 * The vocabulary seed studios are written in. Content modules next to this
 * file read like a studio's own copy; `convex/seedStudio.ts` turns them into
 * rows, with every date relative to the moment the seed runs.
 */
import type { SupportedLocale } from "../i18n";
import type { AccentKey, Currency, OfferingLevel, ThemeKey } from "../studioOptions";

export type Text = { en: string; sv: string };

export type SeedLocation = {
  city: string;
  directions: Text;
  postcode: string;
  street: string;
  venueName: string;
};

/**
 * A dated session, relative to the Monday of the week the seed runs in:
 * `week: -2, weekday: 3` is the Wednesday two weeks ago.
 */
export type SeedSlot = {
  startLocal: string;
  week: number;
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  weekday: number;
};

/** How full sessions are, as a share of capacity (0–1). */
export type SeedFill = {
  /** Sessions that have happened. */
  past: number;
  /** This week and next; later weeks taper off as bookings do. */
  upcoming: number;
};

/** Who an offering is for, so seeded bookings pick plausible clients. */
export type SeedAudience = "everyone" | "newParents" | "women";

export type SeedOffering = {
  audience: SeedAudience;
  capacity: number;
  /** Courses and PT: every session's date and time. */
  dated: ReadonlyArray<SeedSlot>;
  description: Text;
  durationMinutes: number;
  fill: SeedFill;
  /** Unique within the studio; scenarios refer to offerings by it. */
  key: string;
  kind: "class" | "course" | "pt";
  level: OfferingLevel;
  priceOre: number;
  status: "archived" | "draft" | "published";
  summary: Text;
  tags: ReadonlyArray<string>;
  title: Text;
  /** Classes: the weekly slot, from `historyWeeks` ago to the horizon. */
  weekly: { startLocal: string; weekday: number } | null;
};

export type SeedCustomer = {
  email: string;
  /** Which audiences they belong to besides `everyone`. */
  groups: ReadonlyArray<"newParents" | "women">;
  /** Weeks before the seed runs that they first booked. */
  joinedWeeksAgo: number;
  locale: SupportedLocale;
  marketingConsent: boolean;
  name: string;
  notes: string;
  /** How often they come, 0–1: regulars are picked first. */
  regularity: number;
};

/** The moments that make a studio's history look lived in. */
export type SeedScenarios = {
  /** A whole session the coach cancelled, everyone refunded. */
  cancelledSession: { offeringKey: string; reason: string; weeksAgo: number } | null;
  /** Share of past bookings the client cancelled themselves. */
  clientCancellationRate: number;
  /** The next session of this class fills up, with people queueing. */
  fullSessionWaitlist: { offeringKey: string; waiting: number } | null;
  /** Share of past bookings that didn't turn up. */
  noShowRate: number;
  /** Past drop-ins the coach cancelled with half the price back. */
  partialBookingRefunds: number;
  /** A course client who left halfway, refunded for the sessions left. */
  partialCourseRefund: { offeringKey: string } | null;
  /** Share of upcoming bookings to be paid at the studio (still unpaid). */
  payOnSiteRate: number;
  /** A course that is sold out, with people queueing for a place. */
  soldOutCourseWaitlist: { offeringKey: string; waiting: number } | null;
};

export type SeedStudio = {
  about: Text;
  accent: AccentKey;
  bookingState: "open" | "paused";
  cancellationWindowHours: number;
  contact: { email: string | null; instagram: string | null; phone: string | null };
  currency: Currency;
  customers: ReadonlyArray<SeedCustomer>;
  defaultLocale: SupportedLocale;
  feeBasisPoints: number;
  /** The claimed name, or null for a studio still on its placeholder id. */
  handle: string | null;
  /** How many weeks of past sessions to create for weekly classes. */
  historyWeeks: number;
  /** The page's languages, `defaultLocale` among them. */
  languages: ReadonlyArray<SupportedLocale>;
  location: SeedLocation | null;
  name: string;
  offerings: ReadonlyArray<SeedOffering>;
  page: {
    bio: Text;
    faq: ReadonlyArray<{ answer: Text; question: Text }>;
    highlights: ReadonlyArray<{ body: Text; title: Text }>;
    testimonials: ReadonlyArray<{ context: Text; name: string; quote: Text }>;
  };
  /** Names the studio used before; their links redirect to `handle`. */
  previousHandles: ReadonlyArray<string>;
  scenarios: SeedScenarios;
  tagline: Text;
  theme: ThemeKey;
  timeZone: string;
};

/** `count` weekly sessions from `firstWeek`, on one weekday and time. */
export function weeklySlots(opts: {
  count: number;
  firstWeek: number;
  startLocal: string;
  weekday: number;
}): Array<SeedSlot> {
  return Array.from({ length: opts.count }, (_, index) => ({
    startLocal: opts.startLocal,
    week: opts.firstWeek + index,
    weekday: opts.weekday,
  }));
}

/** No scenarios: a quiet studio. */
export const NO_SCENARIOS: SeedScenarios = {
  cancelledSession: null,
  clientCancellationRate: 0,
  fullSessionWaitlist: null,
  noShowRate: 0,
  partialBookingRefunds: 0,
  partialCourseRefund: null,
  payOnSiteRate: 0,
  soldOutCourseWaitlist: null,
};
