/**
 * A small, realistic studio for view and route tests: Kraft Muay Thai on a
 * fixed Tuesday (15 December 2026, 10:00 in Stockholm), with classes, a
 * course, PT, a draft and an archived offering, a full session with a
 * waiting list, and a handful of clients. Build variations with the
 * `…Doc` helpers; register the whole studio on a fake session with
 * `answerStudio`.
 */
import type { FunctionReturnType } from "convex/server";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { vi } from "vitest";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { Doc, Id, TableNames } from "@marvetta/backend/convex/_generated/dataModel";
import { makeResource } from "@marvetta/backend/convex/test.resource";
import { MINUTE_MS, zonedToUtc } from "@marvetta/backend/src/zonedTime";

import type { FakeConvexSession } from "@/test/fakeConvexSession";

/** Tuesday 15 December 2026, 10:00 in Stockholm. */
export const FIXTURE_NOW = Date.UTC(2026, 11, 15, 9, 0);
export const STOCKHOLM = "Europe/Stockholm";

/** Freezes `Date` (not timers) at `at` until disposed, so loaders' `now` is the fixture's. */
export function fixedClockResource(at: number = FIXTURE_NOW) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at);
  return makeResource({ at }, () => {
    vi.useRealTimers();
  });
}

/** A made-up document id; the fake backend never checks its shape. */
export function fakeId<Table extends TableNames>(value: string): Id<Table> {
  // SAFETY: ids are opaque strings to the app; the fake backend keys rows by them.
  return value as Id<Table>;
}

export const STUDIO_ID = fakeId<"studios">("kraft-studio");
export const OTHER_STUDIO_ID = fakeId<"studios">("other-studio");

export function studioDoc(overrides: Partial<Doc<"studios">> = {}): Doc<"studios"> {
  return {
    _creationTime: Date.UTC(2026, 8, 1),
    _id: STUDIO_ID,
    about: {
      en: "Thai boxing for everyone on Södermalm.",
      sv: "Thaiboxning för alla på Södermalm.",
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
    live: false,
    location: {
      city: "Stockholm",
      directions: { en: "Down the stairs in the courtyard.", sv: "Ner för trappan på gården." },
      postcode: "118 46",
      street: "Hornsgatan 54",
      venueName: "Kraft",
    },
    name: "Kraft Muay Thai",
    placeholderId: "c-k7m2qp",
    tagline: { en: "Thai boxing on Södermalm", sv: "Thaiboxning på Södermalm" },
    theme: "bold",
    timeZone: STOCKHOLM,
    ...overrides,
  };
}

export type StudioSettings = FunctionReturnType<typeof api.studios.settings>;

export function settingsFixture(overrides: Partial<StudioSettings> = {}): StudioSettings {
  const studio = overrides.studio ?? studioDoc();
  return {
    handles: studio.handle
      ? [
          { createdAt: Date.UTC(2026, 8, 2), handle: "elin-muaythai", isCurrent: false },
          { createdAt: Date.UTC(2026, 9, 1), handle: studio.handle, isCurrent: true },
        ]
      : [],
    page: {
      bio: {
        en: "Elin has coached Muay Thai for twelve years.",
        sv: "Elin har tränat thaiboxning i tolv år.",
      },
      faq: [
        {
          answer: { en: "No, borrow ours.", sv: "Nej, låna våra." },
          question: { en: "Do I need gloves?", sv: "Behöver jag handskar?" },
        },
      ],
      highlights: [
        {
          body: { en: "Small groups, real technique.", sv: "Små grupper, riktig teknik." },
          title: { en: "Technique first", sv: "Teknik först" },
        },
      ],
      testimonials: [
        {
          context: { en: "Beginners, autumn 2026", sv: "Nybörjare, hösten 2026" },
          name: "Maja",
          quote: { en: "The best hour of my week.", sv: "Veckans bästa timme." },
        },
      ],
    },
    slug: studio.handle ?? studio.placeholderId,
    studio,
    suggestedHandle: studio.handle ? null : "kraft-muay-thai",
    ...overrides,
  };
}

export type MyStudios = FunctionReturnType<typeof api.studios.mine>;

export function mineFixture(studios: Array<Doc<"studios">> = [studioDoc()]): MyStudios {
  return studios.map((studio) => ({
    role: "owner" as const,
    slug: studio.handle ?? studio.placeholderId,
    studio,
  }));
}

/** 15 December 2026 + `days`, as a local date. */
export function fixtureDate(days: number): string {
  const date = new Date(Date.UTC(2026, 11, 15 + days));
  return date.toISOString().slice(0, 10);
}

/** An instant on a fixture day at `time` in Stockholm. */
export function fixtureAt(opts: { days: number; time: string }): number {
  return zonedToUtc({ date: fixtureDate(opts.days), time: opts.time, timeZone: STOCKHOLM });
}

type OfferingInput = Pick<
  Doc<"offerings">,
  "capacity" | "durationMinutes" | "kind" | "priceOre" | "title" | "weekly"
>;

const offeringInput = {
  beginners: {
    capacity: 16,
    durationMinutes: 60,
    kind: "class",
    priceOre: 20_000,
    title: { en: "Muay Thai for beginners", sv: "Muay Thai nybörjare" },
    weekly: { startLocal: "18:30", timeZone: STOCKHOLM, weekday: 2 },
  },
  intro: {
    capacity: 12,
    durationMinutes: 90,
    kind: "course",
    priceOre: 120_000,
    title: { en: "Intro course, 6 weeks", sv: "Introkurs, 6 veckor" },
    weekly: null,
  },
  pt: {
    capacity: 1,
    durationMinutes: 60,
    kind: "pt",
    priceOre: 85_000,
    title: { en: "Personal training with Elin", sv: "PT med Elin" },
    weekly: null,
  },
  women: {
    capacity: 14,
    durationMinutes: 60,
    kind: "class",
    priceOre: 20_000,
    title: { en: "Women's training", sv: "Tjejträning" },
    weekly: { startLocal: "18:00", timeZone: STOCKHOLM, weekday: 4 },
  },
} as const satisfies Record<string, OfferingInput>;

export type OfferingKey = keyof typeof offeringInput;

export function offeringId(key: string): Id<"offerings"> {
  return fakeId<"offerings">(`offering-${key}`);
}

export function offeringDoc(
  key: OfferingKey,
  overrides: Partial<Doc<"offerings">> = {},
): Doc<"offerings"> {
  const input = offeringInput[key];
  return {
    _creationTime: Date.UTC(2026, 8, 3),
    _id: offeringId(key),
    capacity: input.capacity,
    createdAt: Date.UTC(2026, 8, 3),
    description: { en: `${input.title.en}, described.`, sv: `${input.title.sv}, beskriven.` },
    durationMinutes: input.durationMinutes,
    kind: input.kind,
    level: "allLevels",
    priceOre: input.priceOre,
    scheduledThrough: input.kind === "class" ? fixtureDate(84) : null,
    status: "published",
    studioId: STUDIO_ID,
    summary: { en: `${input.title.en} in short.`, sv: `${input.title.sv} i korthet.` },
    tags: [],
    title: { ...input.title },
    weekly: input.weekly && { ...input.weekly },
    ...overrides,
  };
}

export function sessionId(key: string): Id<"sessions"> {
  return fakeId<"sessions">(`session-${key}`);
}

/** A session of `offering` on fixture day `days` at `time`. */
export function sessionDoc(opts: {
  bookedCount: number;
  days: number;
  key: string;
  offering: Doc<"offerings">;
  overrides: Partial<Doc<"sessions">>;
  time: string;
}): Doc<"sessions"> {
  const startsAt = fixtureAt({ days: opts.days, time: opts.time });
  return {
    _creationTime: Date.UTC(2026, 8, 3),
    _id: sessionId(opts.key),
    bookedCount: opts.bookedCount,
    cancelledAt: null,
    cancelReason: null,
    capacity: opts.offering.capacity,
    endsAt: startsAt + opts.offering.durationMinutes * MINUTE_MS,
    icsSequence: 0,
    kind: opts.offering.kind,
    localDate: fixtureDate(opts.days),
    location: null,
    offeringId: opts.offering._id,
    startsAt,
    status: "scheduled",
    studioId: STUDIO_ID,
    timeZone: STOCKHOLM,
    waitlistCount: 0,
    ...opts.overrides,
  };
}

export type ScheduleRow = FunctionReturnType<typeof api.schedule.range>[number]["rows"][number];

export function scheduleRow(opts: {
  offering: Doc<"offerings">;
  session: Doc<"sessions">;
}): ScheduleRow {
  return {
    offering: {
      _id: opts.offering._id,
      kind: opts.offering.kind,
      priceOre: opts.offering.priceOre,
      title: opts.offering.title,
    },
    session: opts.session,
  };
}

export const OFFERINGS = {
  archived: offeringDoc("beginners", {
    _id: offeringId("archived"),
    kind: "course",
    status: "archived",
    title: { en: "Summer bootcamp", sv: "Sommarbootcamp" },
    weekly: null,
  }),
  beginners: offeringDoc("beginners"),
  draft: offeringDoc("women", {
    _id: offeringId("draft"),
    status: "draft",
    title: { en: "Kids' Muay Thai", sv: "Muay Thai för barn" },
  }),
  intro: offeringDoc("intro"),
  pt: offeringDoc("pt"),
  women: offeringDoc("women"),
} as const satisfies Record<string, Doc<"offerings">>;

/** This week and next: today's beginners class, Thursday's full women's class, a course night, PT, a cancelled class and last week's. */
export const SESSIONS = {
  beginnersLastWeek: sessionDoc({
    bookedCount: 13,
    days: -7,
    key: "beginners-last-week",
    offering: OFFERINGS.beginners,
    overrides: {},
    time: "18:30",
  }),
  beginnersNextWeek: sessionDoc({
    bookedCount: 4,
    days: 7,
    key: "beginners-next-week",
    offering: OFFERINGS.beginners,
    overrides: {},
    time: "18:30",
  }),
  beginnersToday: sessionDoc({
    bookedCount: 11,
    days: 0,
    key: "beginners-today",
    offering: OFFERINGS.beginners,
    overrides: {},
    time: "18:30",
  }),
  cancelledFriday: sessionDoc({
    bookedCount: 0,
    days: 3,
    key: "cancelled-friday",
    offering: OFFERINGS.beginners,
    overrides: {
      cancelledAt: Date.UTC(2026, 11, 14),
      cancelReason: "Coach is ill",
      status: "cancelled",
    },
    time: "17:00",
  }),
  introWednesday: sessionDoc({
    bookedCount: 12,
    days: 1,
    key: "intro-wednesday",
    offering: OFFERINGS.intro,
    overrides: {},
    time: "19:00",
  }),
  ptToday: sessionDoc({
    bookedCount: 1,
    days: 0,
    key: "pt-today",
    offering: OFFERINGS.pt,
    overrides: {},
    time: "07:00",
  }),
  womenThursday: sessionDoc({
    bookedCount: 14,
    days: 2,
    key: "women-thursday",
    offering: OFFERINGS.women,
    overrides: { waitlistCount: 3 },
    time: "18:00",
  }),
} as const satisfies Record<string, Doc<"sessions">>;

function offeringOf(session: Doc<"sessions">): Doc<"offerings"> {
  const offering = Object.values(OFFERINGS).find(
    (candidate) => candidate._id === session.offeringId,
  );
  if (!offering) {
    throw new Error(`No fixture offering for ${session.offeringId}`);
  }
  return offering;
}

export function rowOf(session: Doc<"sessions">): ScheduleRow {
  return scheduleRow({ offering: offeringOf(session), session });
}

/** Every fixture session as schedule rows, by start. */
export function allRows(): Array<ScheduleRow> {
  return Object.values(SESSIONS)
    .toSorted((a, b) => a.startsAt - b.startsAt)
    .map(rowOf);
}

export type ScheduleDays = FunctionReturnType<typeof api.schedule.range>;

/** `rows` that start in [from, to), grouped by local date like `schedule.range`. */
export function groupRows(opts: {
  from: number;
  rows: Array<ScheduleRow>;
  to: number;
}): ScheduleDays {
  const days: ScheduleDays = [];
  for (const row of opts.rows) {
    if (row.session.startsAt < opts.from || row.session.startsAt >= opts.to) {
      continue;
    }
    const day = days.at(-1);
    if (day?.localDate === row.session.localDate) {
      day.rows.push(row);
    } else {
      days.push({ localDate: row.session.localDate, rows: [row] });
    }
  }
  return days;
}

export function customerId(key: string): Id<"customers"> {
  return fakeId<"customers">(`customer-${key}`);
}

export function customerDoc(
  key: string,
  overrides: Partial<Doc<"customers">> = {},
): Doc<"customers"> {
  return {
    _creationTime: Date.UTC(2026, 9, 1),
    _id: customerId(key),
    bookingCount: 6,
    createdAt: Date.UTC(2026, 9, 1),
    email: `${key}@example.com`,
    lastVisitAt: fixtureAt({ days: -7, time: "18:30" }),
    lifetimeValueOre: 120_000,
    locale: "sv",
    marketingConsentAt: null,
    name: key,
    notes: "",
    studioId: STUDIO_ID,
    userId: null,
    ...overrides,
  };
}

export const CUSTOMERS = {
  johan: customerDoc("johan", {
    bookingCount: 2,
    createdAt: fixtureAt({ days: -3, time: "12:00" }),
    email: "johan.berg@example.com",
    lastVisitAt: null,
    lifetimeValueOre: 40_000,
    name: "Johan Berg",
  }),
  maja: customerDoc("maja", {
    bookingCount: 24,
    email: "maja.lind@example.com",
    lifetimeValueOre: 480_000,
    marketingConsentAt: Date.UTC(2026, 9, 1),
    name: "Maja Lind",
    notes: "Old knee injury: no jumping knees.",
  }),
  sam: customerDoc("sam", {
    bookingCount: 9,
    email: "sam.okafor@example.com",
    lifetimeValueOre: 180_000,
    locale: "en-GB",
    name: "Sam Okafor",
  }),
} as const satisfies Record<string, Doc<"customers">>;

export type DashboardStats = FunctionReturnType<typeof api.dashboard.stats>;

export function statsFixture(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    attendanceRate: 0.92,
    bookingsThisWeek: 58,
    currency: "SEK",
    fillRate: 0.81,
    newClientsThisMonth: 4,
    revenue: { lastMonthOre: 4_120_000, thisMonthOre: 3_480_000 },
    today: [rowOf(SESSIONS.ptToday), rowOf(SESSIONS.beginnersToday)],
    ...overrides,
  };
}

export type SessionDetail = FunctionReturnType<typeof api.schedule.session>;

export function bookingId(key: string): Id<"bookings"> {
  return fakeId<"bookings">(`booking-${key}`);
}

export function orderId(key: string): Id<"orders"> {
  return fakeId<"orders">(`order-${key}`);
}

type RosterEntry = SessionDetail["roster"][number];

/** One seat in `session` for `customer`, paid by card unless overridden. */
export function rosterEntry(opts: {
  booking: Partial<Doc<"bookings">>;
  customer: Doc<"customers">;
  order: Partial<RosterEntry["order"]>;
  session: Doc<"sessions">;
}): RosterEntry {
  const key = `${opts.session._id}-${opts.customer._id}`;
  const offering = offeringOf(opts.session);
  return {
    booking: {
      _creationTime: Date.UTC(2026, 11, 1),
      _id: bookingId(key),
      cancelledAt: null,
      cancelledBy: null,
      createdAt: Date.UTC(2026, 11, 1),
      customerId: opts.customer._id,
      offeringId: offering._id,
      orderId: orderId(key),
      priceOre: offering.priceOre,
      sessionId: opts.session._id,
      startsAt: opts.session.startsAt,
      status: "confirmed",
      studioId: STUDIO_ID,
      ...opts.booking,
    },
    customer: {
      _id: opts.customer._id,
      email: opts.customer.email,
      name: opts.customer.name,
      notes: opts.customer.notes,
    },
    order: {
      _id: orderId(key),
      paidAt: Date.UTC(2026, 11, 1),
      paymentMethod: "card",
      refundedOre: 0,
      status: "paid",
      totalOre: offering.priceOre,
      ...opts.order,
    },
  };
}

/** Thursday's full women's class: three booked (one unpaid at the studio), one cancelled, two queueing. */
export function sessionDetailFixture(
  session: Doc<"sessions"> = SESSIONS.womenThursday,
): SessionDetail {
  return {
    offering: offeringOf(session),
    roster: [
      rosterEntry({ booking: {}, customer: CUSTOMERS.maja, order: {}, session }),
      rosterEntry({
        booking: {},
        customer: CUSTOMERS.sam,
        order: { paidAt: null, paymentMethod: "on_site", status: "pending" },
        session,
      }),
      rosterEntry({
        booking: {
          cancelledAt: Date.UTC(2026, 11, 10),
          cancelledBy: "client",
          status: "cancelled",
        },
        customer: CUSTOMERS.johan,
        order: { refundedOre: 20_000, status: "refunded" },
        session,
      }),
    ],
    session,
    waitlist: [
      {
        customer: { _id: customerId("ida"), email: "ida@example.com", name: "Ida Nilsson" },
        entry: {
          _creationTime: Date.UTC(2026, 11, 12),
          _id: fakeId<"waitlistEntries">("entry-ida"),
          createdAt: Date.UTC(2026, 11, 12),
          customerId: customerId("ida"),
          offeringId: session.offeringId,
          position: 1,
          sessionId: session._id,
          status: "waiting",
          studioId: STUDIO_ID,
        },
      },
    ],
  };
}

/** What every studio query in this file answers, for `answerStudio`. */
export type StudioWorld = {
  clients: Array<Doc<"customers">>;
  mine: MyStudios;
  offerings: Array<Doc<"offerings">>;
  rows: Array<ScheduleRow>;
  settings: StudioSettings;
  stats: DashboardStats;
};

export function studioWorld(overrides: Partial<StudioWorld> = {}): StudioWorld {
  return {
    clients: Object.values(CUSTOMERS),
    mine: mineFixture(),
    offerings: Object.values(OFFERINGS),
    rows: allRows(),
    settings: settingsFixture(),
    stats: statsFixture(),
    ...overrides,
  };
}

function forbidden() {
  return new ConvexError({ code: "FORBIDDEN", message: "You don't run this studio." });
}

/**
 * Registers the studio queries on `session` from `world`, which tests may
 * change in place (then `session.backend.refresh()`). A studio id that
 * isn't in `world.mine` answers `FORBIDDEN`, like the backend.
 */
export function answerStudio(session: FakeConvexSession, world: StudioWorld) {
  const own = (studioId: Id<"studios">) => {
    if (!world.mine.some((row) => row.studio._id === studioId)) {
      throw forbidden();
    }
  };
  session.answer(api.studios.mine, () => world.mine);
  session.answer(api.studios.settings, (args) => {
    own(args.studioId);
    const row = world.mine.find((candidate) => candidate.studio._id === args.studioId);
    return row && row.studio._id !== world.settings.studio._id
      ? settingsFixture({ studio: row.studio })
      : world.settings;
  });
  session.answer(api.dashboard.stats, (args) => {
    own(args.studioId);
    return world.stats;
  });
  session.answer(api.schedule.range, (args) => {
    own(args.studioId);
    return groupRows({ from: args.from, rows: world.rows, to: args.to });
  });
  session.answer(api.schedule.past, (args) => {
    own(args.studioId);
    const past = world.rows.filter((row) => row.session.startsAt < args.now).toReversed();
    const start = args.paginationOpts.cursor === null ? 0 : Number(args.paginationOpts.cursor);
    const end = start + args.paginationOpts.numItems;
    return {
      continueCursor: String(end),
      isDone: end >= past.length,
      page: past.slice(start, end),
    };
  });
  session.answer(api.schedule.session, (args) => {
    own(args.studioId);
    const row = world.rows.find((candidate) => candidate.session._id === args.sessionId);
    if (!row) {
      throw new ConvexError({ code: "NOT_FOUND", message: "No such sessions row." });
    }
    return sessionDetailFixture(row.session);
  });
  session.answer(api.offerings.list, (args) => {
    own(args.studioId);
    return world.offerings.map((offering) => ({
      nextStartsAt:
        world.rows.find(
          (row) => row.session.offeringId === offering._id && row.session.startsAt > args.now,
        )?.session.startsAt ?? null,
      offering,
    }));
  });
  session.answer(api.offerings.get, (args) => {
    own(args.studioId);
    const offering = world.offerings.find((candidate) => candidate._id === args.offeringId);
    if (!offering) {
      throw new ConvexError({ code: "NOT_FOUND", message: "No such offerings row." });
    }
    return {
      offering,
      sessions: world.rows
        .filter((row) => row.session.offeringId === offering._id)
        .map((row) => row.session),
    };
  });
  session.answer(api.clients.list, (args) => {
    own(args.studioId);
    const sorted =
      args.order === "name"
        ? world.clients.toSorted((a, b) => a.name.localeCompare(b.name))
        : world.clients.toSorted((a, b) => b.createdAt - a.createdAt);
    const start = args.paginationOpts.cursor === null ? 0 : Number(args.paginationOpts.cursor);
    const end = start + args.paginationOpts.numItems;
    return {
      continueCursor: String(end),
      isDone: end >= sorted.length,
      page: sorted.slice(start, end),
    };
  });
  session.answer(api.clients.get, (args) => {
    own(args.studioId);
    const customer = world.clients.find((candidate) => candidate._id === args.customerId);
    if (!customer) {
      throw new ConvexError({ code: "NOT_FOUND", message: "No such customers row." });
    }
    return {
      customer,
      history: world.rows
        .filter((row) => row.session.startsAt < FIXTURE_NOW)
        .slice(0, 2)
        .map((row) => ({
          booking: rosterEntry({ booking: {}, customer, order: {}, session: row.session }).booking,
          offering: { _id: row.offering._id, kind: row.offering.kind, title: row.offering.title },
          session: {
            _id: row.session._id,
            localDate: row.session.localDate,
            startsAt: row.session.startsAt,
            status: row.session.status,
            timeZone: row.session.timeZone,
          },
        })),
      orders: [],
      waitlist: [],
    };
  });
  session.answer(api.studios.checkHandle, (args) => {
    own(args.studioId);
    const handle = args.handle.trim().toLowerCase();
    if (handle === "taken") {
      return { available: false as const, problem: "taken" as const };
    }
    if (handle.length < 3) {
      return { available: false as const, problem: "length" as const };
    }
    return { available: true as const, handle };
  });
}

/** The function name a fake session records for `api.x.y`, for asserting on `session.mutations`. */
export function functionName(reference: Parameters<typeof getFunctionName>[0]): string {
  return getFunctionName(reference);
}
