/**
 * The public side of the fixture studio (`studioFixtures.ts`): Kraft Muay
 * Thai as `publicStudio.*` and `booking.*` return it to anyone, on the same
 * fixed Tuesday. Rows go through the backend's own DTO builders, so the
 * shapes can't drift. Register it all with `answerPublicStudio`.
 */
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { BookingView } from "@marvetta/backend/convex/booking";
import {
  toPublicOffering,
  toPublicSession,
  toPublicStudio,
} from "@marvetta/backend/convex/publicDto";
import type {
  CourseBooking,
  PublicPageContent,
  PublicSession,
  StudioPage,
} from "@marvetta/backend/convex/publicDto";
import { spotsLeft } from "@marvetta/backend/src/bookingRules";

import type { FakeConvexSession } from "@/test/fakeConvexSession";
import {
  CUSTOMERS,
  FIXTURE_NOW,
  OFFERINGS,
  SESSIONS,
  bookingId,
  fakeId,
  orderId,
  settingsFixture,
  studioDoc,
} from "@/test/studioFixtures";

/** A booking link token in the fixtures. */
export const TOKEN = "tok-maja-thursday";
export const COURSE_TOKEN = "tok-sam-intro";

/** What the public queries answer, which tests may change in place. */
export type PublicWorld = {
  bookings: Map<string, BookingView>;
  /** Old handles that redirect to the studio. */
  formerHandles: Array<string>;
  offerings: Array<Doc<"offerings">>;
  page: PublicPageContent;
  sessions: Array<Doc<"sessions">>;
  studio: Doc<"studios">;
};

function published(world: PublicWorld): Array<Doc<"offerings">> {
  return world.offerings.filter((offering) => offering.status === "published");
}

function sessionsOf(world: PublicWorld, offering: Doc<"offerings">): Array<Doc<"sessions">> {
  return world.sessions
    .filter((session) => session.offeringId === offering._id)
    .toSorted((a, b) => a.startsAt - b.startsAt);
}

function courseDates(world: PublicWorld, offering: Doc<"offerings">) {
  const scheduled = sessionsOf(world, offering).filter((session) => session.status === "scheduled");
  const first = scheduled[0];
  const last = scheduled.at(-1);
  return offering.kind === "course" && first && last
    ? { firstStartsAt: first.startsAt, lastStartsAt: last.startsAt, sessionCount: scheduled.length }
    : null;
}

export function publicOffering(world: PublicWorld, offering: Doc<"offerings">) {
  return toPublicOffering({ course: courseDates(world, offering), offering });
}

/** `publicStudio.page` for the world's studio. */
export function studioPageFixture(world: PublicWorld): StudioPage {
  return {
    kind: "studio",
    offerings: published(world).map((offering) => publicOffering(world, offering)),
    page: world.page,
    studio: toPublicStudio(world.studio),
  };
}

function publicSession(world: PublicWorld, opts: { now: number; session: Doc<"sessions"> }) {
  const offering = world.offerings.find((candidate) => candidate._id === opts.session.offeringId)!;
  return toPublicSession({ now: opts.now, offering, session: opts.session });
}

function courseBooking(
  world: PublicWorld,
  opts: { now: number; offering: Doc<"offerings"> },
): CourseBooking {
  const scheduled = sessionsOf(world, opts.offering).filter(
    (session) => session.status === "scheduled",
  );
  const first = scheduled[0];
  if (!first) {
    return { availability: "cancelled", spotsLeft: 0, waitlistCount: 0, waitlistOpen: false };
  }
  const left = Math.min(...scheduled.map((session) => spotsLeft(session)));
  const availability = first.startsAt <= opts.now ? "started" : left === 0 ? "full" : "open";
  return { availability, spotsLeft: left, waitlistCount: 0, waitlistOpen: availability === "full" };
}

/** Kraft's fixture world: published classes, the course, PT, a page with every section. */
export function publicWorld(overrides: Partial<PublicWorld> = {}): PublicWorld {
  return {
    bookings: new Map([
      [TOKEN, bookingViewFixture({ session: SESSIONS.womenThursday, token: TOKEN })],
      [COURSE_TOKEN, bookingViewFixture({ session: SESSIONS.introWednesday, token: COURSE_TOKEN })],
    ]),
    formerHandles: ["elin-muaythai"],
    offerings: Object.values(OFFERINGS),
    page: settingsFixture().page,
    sessions: Object.values(SESSIONS),
    studio: studioDoc(),
    ...overrides,
  };
}

/** A booking link's view: one seat in `session`, unpaid (pay at the studio), cancellable. */
export function bookingViewFixture(opts: { session: Doc<"sessions">; token: string }): BookingView {
  const studio = studioDoc();
  const offering = Object.values(OFFERINGS).find(
    (candidate) => candidate._id === opts.session.offeringId,
  )!;
  const customer = offering.kind === "course" ? CUSTOMERS.sam : CUSTOMERS.maja;
  return {
    cancellation: { state: "allowed", until: opts.session.startsAt - 24 * 3_600_000 },
    customer: { email: customer.email, locale: customer.locale, name: customer.name },
    offering: toPublicOffering({ course: null, offering }),
    order: {
      _id: orderId(opts.token),
      createdAt: FIXTURE_NOW,
      currency: "SEK",
      paidAt: null,
      paymentMethod: "on_site",
      refundedOre: 0,
      status: "pending",
      totalOre: offering.priceOre,
    },
    sessions: [
      {
        bookingId: bookingId(opts.token),
        bookingStatus: "confirmed",
        cancelReason: null,
        endsAt: opts.session.endsAt,
        icsSequence: 0,
        localDate: opts.session.localDate,
        location: studio.location,
        sessionId: opts.session._id,
        sessionStatus: "scheduled",
        startsAt: opts.session.startsAt,
        timeZone: opts.session.timeZone,
      },
    ],
    studio: toPublicStudio(studio),
    token: opts.token,
  };
}

/**
 * Registers the public studio queries on `session` from `world`: the page
 * by slug (its handle; an old handle or claimed placeholder id redirects;
 * anything else is null), the schedule, offerings, sessions and booking
 * links. They answer signed out, like the backend.
 */
export function answerPublicStudio(session: FakeConvexSession, world: PublicWorld) {
  const resolve = (slug: string) => {
    const studio = world.studio;
    const current = studio.handle ?? studio.placeholderId;
    if (slug.toLowerCase() === current) {
      return "studio" as const;
    }
    if (world.formerHandles.includes(slug) || (studio.handle && slug === studio.placeholderId)) {
      return "redirect" as const;
    }
    return null;
  };
  session.answerPublic(api.publicStudio.page, (args) => {
    const found = resolve(args.slug);
    if (found === "redirect") {
      return { handle: toPublicStudio(world.studio).slug, kind: "redirect" as const };
    }
    return found ? studioPageFixture(world) : null;
  });
  session.answerPublic(api.publicStudio.schedule, (args) => {
    if (resolve(args.slug) !== "studio") {
      return null;
    }
    const ids = new Set(published(world).map((offering) => offering._id));
    const days: Array<{ localDate: string; sessions: Array<PublicSession> }> = [];
    const upcoming = world.sessions
      .filter(
        (row) =>
          ids.has(row.offeringId) &&
          row.startsAt > args.now &&
          row.startsAt < args.now + args.weeks * 7 * 86_400_000,
      )
      .toSorted((a, b) => a.startsAt - b.startsAt);
    for (const row of upcoming) {
      const publicRow = publicSession(world, { now: args.now, session: row });
      const day = days.at(-1);
      if (day?.localDate === row.localDate) {
        day.sessions.push(publicRow);
      } else {
        days.push({ localDate: row.localDate, sessions: [publicRow] });
      }
    }
    return { days, studio: toPublicStudio(world.studio) };
  });
  session.answerPublic(api.publicStudio.offering, (args) => {
    const offering = published(world).find((candidate) => candidate._id === args.offeringId);
    if (!offering) {
      return null;
    }
    const rows = sessionsOf(world, offering).filter(
      (row) => offering.kind === "course" || row.startsAt > args.now,
    );
    return {
      course: offering.kind === "course" ? courseBooking(world, { now: args.now, offering }) : null,
      offering: publicOffering(world, offering),
      sessions: rows.map((row) => publicSession(world, { now: args.now, session: row })),
      studio: toPublicStudio(world.studio),
    };
  });
  session.answerPublic(api.publicStudio.session, (args) => {
    const row = world.sessions.find((candidate) => candidate._id === args.sessionId);
    const offering = row && published(world).find((candidate) => candidate._id === row.offeringId);
    if (!row || !offering) {
      return null;
    }
    return {
      offering: publicOffering(world, offering),
      session: publicSession(world, { now: args.now, session: row }),
      studio: toPublicStudio(world.studio),
    };
  });
  session.answerPublic(api.booking.byToken, (args) => world.bookings.get(args.token) ?? null);
}

/** Hannah's early studio: on its placeholder id, English only, no testimonials, in pounds. */
export function hannahWorld(): PublicWorld {
  const studio = studioDoc({
    _id: fakeId<"studios">("hannah-studio"),
    about: { en: "Small-group mat Pilates in Clerkenwell.", sv: "" },
    accent: "rose",
    contact: { email: "hello@hannahpricepilates.example", instagram: null, phone: null },
    currency: "GBP",
    defaultLocale: "en-GB",
    handle: null,
    languages: ["en-GB"],
    location: null,
    name: "Hannah Price Pilates",
    placeholderId: "c-h4nn4p",
    tagline: { en: "Small-group mat Pilates in Clerkenwell.", sv: "" },
    theme: "sunrise",
    timeZone: "Europe/London",
  });
  const mat: Doc<"offerings"> = {
    ...OFFERINGS.beginners,
    priceOre: 1800,
    title: { en: "Mat Pilates", sv: "" },
  };
  return publicWorld({
    bookings: new Map(),
    formerHandles: [],
    offerings: [mat],
    page: {
      bio: { en: "I'm Hannah.", sv: "" },
      faq: [],
      highlights: [],
      testimonials: [],
    },
    sessions: [SESSIONS.beginnersToday, SESSIONS.beginnersNextWeek].map((row) => ({
      ...row,
      timeZone: "Europe/London",
    })),
    studio,
  });
}

/** A public session row to vary in unit tests: an open drop-in class today at 10:00. */
export function publicSessionFixture(overrides: Partial<PublicSession>): PublicSession {
  return {
    _id: fakeId<"sessions">("session-row"),
    availability: "open",
    cancelReason: null,
    capacity: 10,
    endsAt: FIXTURE_NOW + 3_600_000,
    kind: "class",
    localDate: "2026-12-15",
    location: null,
    offeringId: fakeId<"offerings">("offering-row"),
    priceOre: 20_000,
    spotsLeft: 4,
    startsAt: FIXTURE_NOW,
    timeZone: "Europe/Stockholm",
    title: { en: "Class", sv: "Pass" },
    waitlistCount: 0,
    waitlistOpen: false,
    ...overrides,
  };
}
