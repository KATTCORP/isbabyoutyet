/**
 * Fixture data for the marketing site's product shots: the real components
 * (the themed studio page, session cards, the booking step, the coach's
 * dashboard, schedule and clients) rendered with these static props, so a
 * screenshot on the marketing site always matches the product.
 *
 * Kraft Muay Thai is a made-up studio (it mirrors the seeded test coach
 * Elin's); Norrsken Studio is the public demo at `/norrsken-studio`, built
 * from its seed content. Every date is relative to one fixed Tuesday.
 */
import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { Doc, Id, TableNames } from "@marvetta/backend/convex/_generated/dataModel";
import type { BookingView } from "@marvetta/backend/convex/booking";
import type {
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import type { ScheduleRow } from "@marvetta/backend/convex/schedule";
import type { LocalizedText } from "@marvetta/backend/convex/validators";
import { DEMO_STUDIO, DEMO_STUDIO_HANDLE } from "@marvetta/backend/src/seedStudios/demoStudio";
import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";
import { MINUTE_MS, zonedToUtc } from "@marvetta/backend/src/zonedTime";

import { exampleId } from "@/lib/ids";

const STOCKHOLM = "Europe/Stockholm";

/** Tuesday 15 December 2026, 10:00 in Stockholm: "now" in every shot. */
export const SHOWCASE_NOW = Date.UTC(2026, 11, 15, 9, 0);
export const SHOWCASE_TODAY = "2026-12-15";

/** A made-up document id: the shots never reach the backend. */
function showcaseId<Table extends TableNames>(value: string): Id<Table> {
  return exampleId<Table>(value);
}

/** The showcase Tuesday + `days`, as a local date. */
function showcaseDate(days: number): string {
  return new Date(Date.UTC(2026, 11, 15 + days)).toISOString().slice(0, 10);
}

function showcaseAt(opts: { days: number; time: string }): number {
  return zonedToUtc({ date: showcaseDate(opts.days), time: opts.time, timeZone: STOCKHOLM });
}

// ------------------------------------------------------------- Kraft studio

export const KRAFT_STUDIO_ID = showcaseId<"studios">("showcase-kraft");

const kraftLocation = {
  city: "Stockholm",
  directions: {
    en: "Down the stairs in the courtyard, the red door.",
    sv: "Ner för trappan på gården, den röda dörren.",
  },
  postcode: "118 46",
  street: "Hornsgatan 54",
  venueName: "Kraft",
} as const satisfies Doc<"studios">["location"];

const KRAFT_STUDIO_DOC: Doc<"studios"> = {
  _creationTime: Date.UTC(2026, 8, 1),
  _id: KRAFT_STUDIO_ID,
  about: {
    en: "Muay Thai on Södermalm for beginners, women and new mums.",
    sv: "Muay Thai på Södermalm för nybörjare, tjejer och nyblivna mammor.",
  },
  accent: "clay",
  bookingState: "open",
  cancellationWindowHours: 24,
  contact: { email: "hej@kraftmuaythai.se", instagram: "kraftmuaythai", phone: null },
  createdAt: Date.UTC(2026, 8, 1),
  currency: "SEK",
  defaultLocale: "sv",
  feeBasisPoints: 0,
  handle: "kraftmuaythai",
  isDemo: false,
  languages: ["sv", "en-GB"],
  live: false,
  location: kraftLocation,
  name: "Kraft Muay Thai",
  placeholderId: "c-k7m2qp",
  tagline: {
    en: "Muay Thai on Södermalm for beginners, women and new mums.",
    sv: "Muay Thai på Södermalm för nybörjare, tjejer och nyblivna mammor.",
  },
  theme: "fightnight",
  timeZone: STOCKHOLM,
};

export const KRAFT_STUDIO: PublicStudio = {
  _id: KRAFT_STUDIO_ID,
  about: KRAFT_STUDIO_DOC.about,
  accent: "clay",
  booking: "open",
  cancellationWindowHours: 24,
  contact: KRAFT_STUDIO_DOC.contact,
  currency: "SEK",
  defaultLocale: "sv",
  handle: "kraftmuaythai",
  languages: ["sv", "en-GB"],
  location: kraftLocation,
  name: "Kraft Muay Thai",
  placeholderId: "c-k7m2qp",
  showcase: false,
  slug: "kraftmuaythai",
  tagline: KRAFT_STUDIO_DOC.tagline,
  theme: "fightnight",
  timeZone: STOCKHOLM,
};

type ShowcaseOffering = {
  capacity: number;
  description: LocalizedText;
  durationMinutes: number;
  key: string;
  kind: Doc<"offerings">["kind"];
  level: Doc<"offerings">["level"];
  priceOre: number;
  summary: LocalizedText;
  title: LocalizedText;
  weekly: { startLocal: string; weekday: number } | null;
};

const kraftOfferings = {
  beginners: {
    capacity: 16,
    description: {
      en: "Stance, guard, the basic kicks and punches, pad work in pairs. No experience needed.",
      sv: "Grundställning, gard, de första sparkarna och slagen, mittsarbete i par. Ingen erfarenhet krävs.",
    },
    durationMinutes: 60,
    key: "beginners",
    kind: "class",
    level: "beginner",
    priceOre: 20_000,
    summary: { en: "Your first Muay Thai class.", sv: "Ditt första thaiboxningspass." },
    title: { en: "Muay Thai for beginners", sv: "Muay Thai nybörjare" },
    weekly: { startLocal: "18:30", weekday: 2 },
  },
  mums: {
    capacity: 10,
    description: {
      en: "Six Wednesday mornings of gentle Muay Thai with your baby beside you on a blanket.",
      sv: "Sex onsdagsförmiddagar med mjuk thaiboxning och bebisen bredvid dig på en filt.",
    },
    durationMinutes: 60,
    key: "mums",
    kind: "course",
    level: "allLevels",
    priceOre: 120_000,
    summary: { en: "Train with your baby beside you.", sv: "Träna med bebisen bredvid." },
    title: { en: "Mums with baby, 6 weeks", sv: "Mammaträning med bebis, 6 veckor" },
    weekly: null,
  },
  pt: {
    capacity: 1,
    description: {
      en: "An hour one-to-one with Elin: technique, conditioning or a plan for your first fight.",
      sv: "En timme på tu man hand med Elin: teknik, kondition eller en plan inför första matchen.",
    },
    durationMinutes: 60,
    key: "pt",
    kind: "pt",
    level: "allLevels",
    priceOre: 85_000,
    summary: { en: "One-to-one with Elin.", sv: "En-mot-en med Elin." },
    title: { en: "Personal training with Elin", sv: "PT med Elin" },
    weekly: null,
  },
  women: {
    capacity: 14,
    description: {
      en: "Pads, bags and partner drills in a women-only group. All levels.",
      sv: "Mittsar, säckar och partnerövningar i en grupp bara för tjejer. Alla nivåer.",
    },
    durationMinutes: 60,
    key: "women",
    kind: "class",
    level: "allLevels",
    priceOre: 20_000,
    summary: { en: "Women-only Muay Thai.", sv: "Thaiboxning bara för tjejer." },
    title: { en: "Women's training", sv: "Tjejträning" },
    weekly: { startLocal: "18:00", weekday: 4 },
  },
} as const satisfies Record<string, ShowcaseOffering>;

type KraftOfferingKey = keyof typeof kraftOfferings;

function offeringIdOf(key: string): Id<"offerings"> {
  return showcaseId<"offerings">(`showcase-offering-${key}`);
}

function publicOffering(
  offering: ShowcaseOffering,
  course: PublicOffering["course"],
): PublicOffering {
  return {
    _id: offeringIdOf(offering.key),
    capacity: offering.capacity,
    course,
    description: offering.description,
    durationMinutes: offering.durationMinutes,
    kind: offering.kind,
    level: offering.level,
    priceOre: offering.priceOre,
    summary: offering.summary,
    tags: [],
    title: offering.title,
    weekly: offering.weekly && { ...offering.weekly, timeZone: STOCKHOLM },
  };
}

/** The mums' course: six Wednesdays at 10:00 from tomorrow. */
const MUMS_COURSE_DAYS = [1, 8, 15, 22, 29, 36];

export const KRAFT_OFFERINGS: ReadonlyArray<PublicOffering> = [
  publicOffering(kraftOfferings.beginners, null),
  publicOffering(kraftOfferings.women, null),
  publicOffering(kraftOfferings.mums, {
    firstStartsAt: showcaseAt({ days: 1, time: "10:00" }),
    lastStartsAt: showcaseAt({ days: 36, time: "10:00" }),
    sessionCount: MUMS_COURSE_DAYS.length,
  }),
  publicOffering(kraftOfferings.pt, null),
];

type ShowcaseSession = {
  bookedCount: number;
  days: number;
  key: string;
  offering: KraftOfferingKey;
  time: string;
  waitlistCount: number;
};

/** The week ahead at Kraft: today's beginners, a full women's class with a queue, the course. */
const kraftWeek: ReadonlyArray<ShowcaseSession> = [
  { bookedCount: 9, days: -1, key: "mon-pt", offering: "pt", time: "07:00", waitlistCount: 0 },
  { bookedCount: 1, days: 0, key: "tue-pt", offering: "pt", time: "07:30", waitlistCount: 0 },
  {
    bookedCount: 11,
    days: 0,
    key: "tue-beginners",
    offering: "beginners",
    time: "18:30",
    waitlistCount: 0,
  },
  { bookedCount: 8, days: 1, key: "wed-mums", offering: "mums", time: "10:00", waitlistCount: 0 },
  {
    bookedCount: 14,
    days: 2,
    key: "thu-women",
    offering: "women",
    time: "18:00",
    waitlistCount: 3,
  },
  {
    bookedCount: 13,
    days: 3,
    key: "fri-beginners",
    offering: "beginners",
    time: "17:30",
    waitlistCount: 0,
  },
  { bookedCount: 1, days: 4, key: "sat-pt", offering: "pt", time: "10:00", waitlistCount: 0 },
  {
    bookedCount: 6,
    days: 7,
    key: "next-beginners",
    offering: "beginners",
    time: "18:30",
    waitlistCount: 0,
  },
];

function sessionDocOf(session: ShowcaseSession): Doc<"sessions"> {
  const offering = kraftOfferings[session.offering];
  const startsAt = showcaseAt({ days: session.days, time: session.time });
  return {
    _creationTime: Date.UTC(2026, 8, 3),
    _id: showcaseId<"sessions">(`showcase-session-${session.key}`),
    bookedCount: Math.min(session.bookedCount, offering.capacity),
    cancelledAt: null,
    cancelReason: null,
    capacity: offering.capacity,
    endsAt: startsAt + offering.durationMinutes * MINUTE_MS,
    icsSequence: 0,
    kind: offering.kind,
    localDate: showcaseDate(session.days),
    location: null,
    offeringId: offeringIdOf(offering.key),
    startsAt,
    status: "scheduled",
    studioId: KRAFT_STUDIO_ID,
    timeZone: STOCKHOLM,
    waitlistCount: session.waitlistCount,
  };
}

function scheduleRowOf(session: ShowcaseSession): ScheduleRow {
  const offering = kraftOfferings[session.offering];
  return {
    offering: {
      _id: offeringIdOf(offering.key),
      kind: offering.kind,
      priceOre: offering.priceOre,
      title: offering.title,
    },
    session: sessionDocOf(session),
  };
}

function publicSessionOf(session: ShowcaseSession): PublicSession {
  const doc = sessionDocOf(session);
  const offering = kraftOfferings[session.offering];
  const spotsLeft = doc.capacity - doc.bookedCount;
  const availability = spotsLeft === 0 ? "full" : "open";
  return {
    _id: doc._id,
    availability,
    cancelReason: null,
    capacity: doc.capacity,
    endsAt: doc.endsAt,
    kind: doc.kind,
    localDate: doc.localDate,
    location: null,
    offeringId: doc.offeringId,
    priceOre: offering.priceOre,
    spotsLeft,
    startsAt: doc.startsAt,
    timeZone: STOCKHOLM,
    title: offering.title,
    waitlistCount: doc.waitlistCount,
    waitlistOpen: availability === "full" && doc.kind !== "course",
  };
}

function sessionNamed(key: string): ShowcaseSession {
  // Every key below is in `kraftWeek`.
  return kraftWeek.find((session) => session.key === key)!;
}

/** Drop-in classes coming up on Kraft's public page, soonest first (the course books as a whole). */
export const KRAFT_UPCOMING: ReadonlyArray<PublicSession> = [
  "tue-beginners",
  "thu-women",
  "fri-beginners",
].map((key) => publicSessionOf(sessionNamed(key)));

/** Today's beginners' class, bookable: next up in the hero, and the session the booking step shows. */
export const KRAFT_BOOKABLE: PublicSession = publicSessionOf(sessionNamed("tue-beginners"));

/** Thursday's women's class: full, three waiting. */
export const KRAFT_FULL: PublicSession = publicSessionOf(sessionNamed("thu-women"));

export const KRAFT_BEGINNERS_OFFERING: PublicOffering = KRAFT_OFFERINGS[0]!;

// --------------------------------------------------------- the coach's side

type ScheduleDays = FunctionReturnType<typeof api.schedule.range>;

function daysOf(sessions: ReadonlyArray<ShowcaseSession>): ScheduleDays {
  const days: ScheduleDays = [];
  for (const row of sessions.map(scheduleRowOf)) {
    const day = days.at(-1);
    if (day?.localDate === row.session.localDate) {
      day.rows.push(row);
    } else {
      days.push({ localDate: row.session.localDate, rows: [row] });
    }
  }
  return days;
}

/** Monday 14 – Sunday 20 December, the week the schedule shot shows. */
export const KRAFT_WEEK_MONDAY = showcaseDate(-1);
export const KRAFT_WEEK: ScheduleDays = daysOf(kraftWeek.filter((session) => session.days < 6));

/** Today onwards, as the dashboard loads it. */
export const KRAFT_UPCOMING_DAYS: ScheduleDays = daysOf(
  kraftWeek.filter((session) => session.days >= 0),
);

/** Kraft's rows waiting on a seat (the dashboard's queue panel, the waiting-list shot). */
export const KRAFT_SESSION_ROWS: ReadonlyArray<ScheduleRow> = [
  "tue-beginners",
  "wed-mums",
  "thu-women",
].map((key) => scheduleRowOf(sessionNamed(key)));

export const KRAFT_STATS: FunctionReturnType<typeof api.dashboard.stats> = {
  attendanceRate: 0.94,
  bookingsThisWeek: 58,
  currency: "SEK",
  fillRate: 0.86,
  newClientsThisMonth: 9,
  revenue: { lastMonthOre: 2_840_000, otherCurrencies: [], thisMonthOre: 3_215_000 },
  today: kraftWeek.filter((session) => session.days === 0).map(scheduleRowOf),
};

export const KRAFT_SETTINGS: FunctionReturnType<typeof api.studios.settings> = {
  handles: [{ createdAt: Date.UTC(2026, 8, 2), handle: "kraftmuaythai", isCurrent: true }],
  page: {
    bio: { en: "", sv: "" },
    faq: [],
    highlights: [],
    testimonials: [],
  },
  slug: "kraftmuaythai",
  studio: KRAFT_STUDIO_DOC,
  suggestedHandle: null,
};

type ShowcaseClient = {
  bookingCount: number;
  daysAgo: number;
  key: string;
  lastVisitDaysAgo: number | null;
  lifetimeValueOre: number;
  locale: Doc<"customers">["locale"];
  marketing: boolean;
  name: string;
};

const DAY_MS = 86_400_000;

function clientDoc(client: ShowcaseClient): Doc<"customers"> {
  const createdAt = SHOWCASE_NOW - client.daysAgo * DAY_MS;
  return {
    _creationTime: createdAt,
    _id: showcaseId<"customers">(`showcase-client-${client.key.replaceAll(".", "-")}`),
    bookingCount: client.bookingCount,
    createdAt,
    email: `${client.key}@example.com`,
    lastVisitAt:
      client.lastVisitDaysAgo === null ? null : SHOWCASE_NOW - client.lastVisitDaysAgo * DAY_MS,
    lifetimeValueOre: client.lifetimeValueOre,
    locale: client.locale,
    marketingConsentAt: client.marketing ? createdAt : null,
    name: client.name,
    notes: "",
    studioId: KRAFT_STUDIO_ID,
    userId: null,
  };
}

const kraftClients: ReadonlyArray<ShowcaseClient> = [
  {
    bookingCount: 41,
    daysAgo: 400,
    key: "maja.lindgren",
    lastVisitDaysAgo: 2,
    lifetimeValueOre: 812_000,
    locale: "sv",
    marketing: true,
    name: "Maja Lindgren",
  },
  {
    bookingCount: 33,
    daysAgo: 310,
    key: "sara.holm",
    lastVisitDaysAgo: 5,
    lifetimeValueOre: 660_000,
    locale: "sv",
    marketing: true,
    name: "Sara Holm",
  },
  {
    bookingCount: 26,
    daysAgo: 280,
    key: "amira.haddad",
    lastVisitDaysAgo: 1,
    lifetimeValueOre: 520_000,
    locale: "en-GB",
    marketing: false,
    name: "Amira Haddad",
  },
  {
    bookingCount: 12,
    daysAgo: 90,
    key: "johanna.ek",
    lastVisitDaysAgo: 7,
    lifetimeValueOre: 240_000,
    locale: "sv",
    marketing: true,
    name: "Johanna Ek",
  },
  {
    bookingCount: 6,
    daysAgo: 40,
    key: "lina.berg",
    lastVisitDaysAgo: 8,
    lifetimeValueOre: 120_000,
    locale: "sv",
    marketing: false,
    name: "Lina Berg",
  },
  {
    bookingCount: 6,
    daysAgo: 12,
    key: "emma.clarke",
    lastVisitDaysAgo: 6,
    lifetimeValueOre: 120_000,
    locale: "en-GB",
    marketing: true,
    name: "Emma Clarke",
  },
  {
    bookingCount: 1,
    daysAgo: 4,
    key: "nora.svensson",
    lastVisitDaysAgo: null,
    lifetimeValueOre: 0,
    locale: "sv",
    marketing: false,
    name: "Nora Svensson",
  },
];

/** Made-up clients for the clients shot, busiest first. */
export const KRAFT_CLIENTS: Array<Doc<"customers">> = kraftClients.map(clientDoc);

/** Joined this month: the dashboard's new-clients panel. */
export const KRAFT_NEW_CLIENTS: Array<Doc<"customers">> = KRAFT_CLIENTS.filter(
  (client) => SHOWCASE_NOW - client.createdAt < 20 * DAY_MS,
).toReversed();

/** Sara's booking link for the mums' course: one order, six dated sessions, one calendar file. */
export const KRAFT_COURSE_BOOKING: BookingView = {
  cancellation: { state: "allowed", until: showcaseAt({ days: 0, time: "10:00" }) },
  customer: { email: "sara.holm@example.com", locale: "sv", name: "Sara Holm" },
  offering: KRAFT_OFFERINGS[2]!,
  order: {
    _id: showcaseId<"orders">("showcase-order-sara"),
    createdAt: SHOWCASE_NOW,
    currency: "SEK",
    paidAt: null,
    paymentMethod: "on_site",
    refundedOre: 0,
    status: "pending",
    totalOre: kraftOfferings.mums.priceOre,
  },
  sessions: MUMS_COURSE_DAYS.map((days, index) => {
    const startsAt = showcaseAt({ days, time: "10:00" });
    return {
      bookingId: showcaseId<"bookings">(`showcase-booking-${index}`),
      bookingStatus: "confirmed" as const,
      cancelReason: null,
      endsAt: startsAt + 60 * MINUTE_MS,
      icsSequence: 0,
      localDate: showcaseDate(days),
      location: kraftLocation,
      sessionId: showcaseId<"sessions">(`showcase-course-${index}`),
      sessionStatus: "scheduled" as const,
      startsAt,
      timeZone: STOCKHOLM,
    };
  }),
  studio: KRAFT_STUDIO,
  token: "showcase",
};

// ------------------------------------------------------- the demo studio

/** The public demo studio, as its page shows it (booking switched off). */
export const DEMO_PUBLIC_STUDIO: PublicStudio = {
  _id: showcaseId<"studios">("showcase-norrsken"),
  about: DEMO_STUDIO.about,
  accent: DEMO_STUDIO.accent,
  booking: "demo",
  cancellationWindowHours: DEMO_STUDIO.cancellationWindowHours,
  contact: DEMO_STUDIO.contact,
  currency: DEMO_STUDIO.currency,
  defaultLocale: DEMO_STUDIO.defaultLocale,
  handle: DEMO_STUDIO_HANDLE,
  languages: [...DEMO_STUDIO.languages],
  location: DEMO_STUDIO.location,
  name: DEMO_STUDIO.name,
  placeholderId: "c-n0rrsk",
  showcase: true,
  slug: DEMO_STUDIO_HANDLE,
  tagline: DEMO_STUDIO.tagline,
  theme: DEMO_STUDIO.theme,
  timeZone: DEMO_STUDIO.timeZone,
};

export const DEMO_OFFERINGS: ReadonlyArray<PublicOffering> = DEMO_STUDIO.offerings
  .filter((offering) => offering.status === "published")
  .map((offering) =>
    publicOffering(
      {
        capacity: offering.capacity,
        description: offering.description,
        durationMinutes: offering.durationMinutes,
        key: `demo-${offering.key}`,
        kind: offering.kind,
        level: offering.level,
        priceOre: offering.priceOre,
        summary: offering.summary,
        title: offering.title,
        weekly: offering.weekly,
      },
      null,
    ),
  );

/** The demo's next class, for its hero's "next up". */
export const DEMO_NEXT: PublicSession = {
  _id: showcaseId<"sessions">("showcase-demo-next"),
  availability: "open",
  cancelReason: null,
  capacity: 18,
  endsAt: showcaseAt({ days: 1, time: "19:00" }),
  kind: "class",
  localDate: showcaseDate(1),
  location: null,
  offeringId: DEMO_OFFERINGS[1]!._id,
  priceOre: DEMO_OFFERINGS[1]!.priceOre,
  spotsLeft: 4,
  startsAt: showcaseAt({ days: 1, time: "18:00" }),
  timeZone: STOCKHOLM,
  title: DEMO_OFFERINGS[1]!.title,
  waitlistCount: 0,
  waitlistOpen: false,
};

/** A studio in every theme, for the theme gallery: who might pick it, and its accent. */
export const THEME_SHOWCASE = [
  {
    accent: "clay",
    city: "Stockholm",
    name: "Kraft Muay Thai",
    tagline: { en: "Muay Thai on Södermalm.", sv: "Thaiboxning på Södermalm." },
    theme: "fightnight",
  },
  {
    accent: "forest",
    city: "Göteborg",
    name: "Norrsken Studio",
    tagline: { en: "Strength, yoga and mobility.", sv: "Styrka, yoga och rörlighet." },
    theme: "botanical",
  },
  {
    accent: "rose",
    city: "Uppsala",
    name: "Mjuk Mamma",
    tagline: { en: "Postnatal training, baby welcome.", sv: "Mammaträning, bebis välkommen." },
    theme: "sunrise",
  },
  {
    accent: "ochre",
    city: "Umeå",
    name: "Stark PT",
    tagline: { en: "Personal training that sticks.", sv: "Personlig träning som håller." },
    theme: "chalkboard",
  },
  {
    accent: "coral",
    city: "Malmö",
    name: "Bakgården Dans",
    tagline: {
      en: "Street dance in a backyard studio.",
      sv: "Streetdans i en studio på bakgården.",
    },
    theme: "riso",
  },
  {
    accent: "teal",
    city: "Lund",
    name: "Lugna Banan",
    tagline: { en: "Swim technique for grown-ups.", sv: "Simteknik för vuxna." },
    theme: "pool",
  },
  {
    accent: "plum",
    city: "Stockholm",
    name: "Spegelsalen",
    tagline: { en: "Heels, jazz and showcase classes.", sv: "Heels, jazz och showcaseklasser." },
    theme: "stage",
  },
] as const satisfies ReadonlyArray<{
  accent: AccentKey;
  city: string;
  name: string;
  tagline: LocalizedText;
  theme: ThemeKey;
}>;

export type ThemeShowcase = (typeof THEME_SHOWCASE)[number];

/** A studio in `THEME_SHOWCASE` as its public page sees it, for a hero in that theme. */
export function themedStudio(entry: ThemeShowcase): PublicStudio {
  return {
    ...KRAFT_STUDIO,
    _id: showcaseId<"studios">(`showcase-${entry.theme}`),
    accent: entry.accent,
    location: { ...kraftLocation, city: entry.city },
    name: entry.name,
    tagline: entry.tagline,
    theme: entry.theme,
  };
}
