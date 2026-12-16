/**
 * Turns a seed studio (`src/seedStudios/`) into rows, every date relative to
 * `now`. A new studio starts with {@link createSeedStudio} (the studio, page,
 * owner and handles); the rest is the nightly reset's (`demoReset.ts`),
 * which wipes the studio and then runs, each step its own transaction:
 *
 * 1. {@link restoreSeedStudio} and {@link seedCatalogue}: settings, page and
 *    handles back as seeded, then the offerings and sessions (weekly classes
 *    from `historyWeeks` ago to the horizon) and the customers.
 * 2. {@link seedOfferingBookings}, per offering: past bookings (attended,
 *    no-shows, client cancellations inside and outside the window) and
 *    upcoming ones; skipped once the offering has any.
 * 3. {@link seedScenarios}: the coach's sick day, partial refunds, a full
 *    class and a sold-out course with queues; skipped once the studio has a
 *    waiting list. Then every customer's totals are recomputed.
 *
 * Bookings go through the same helpers as the app (`bookingCore.ts`,
 * `bookingFlows.ts`), so counters, orders and refunds stay consistent.
 */
import type { WithoutSystemFields } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseWriter } from "./_generated/server";
import { splitPrice } from "../src/bookingRules";
import { seededRandom } from "../src/seedStudios/random";
import type {
  SeedCustomer,
  SeedOffering,
  SeedScenarios,
  SeedSlot,
  SeedStudio,
} from "../src/seedStudios/types";
import { SCHEDULE_HORIZON_WEEKS } from "../src/studioOptions";
import {
  DAY_MS,
  HOUR_MS,
  MINUTE_MS,
  addDays,
  startOfWeek,
  toLocalDate,
  weeklyOccurrences,
  zonedToUtc,
} from "../src/zonedTime";
import type { WeeklyRule } from "../src/zonedTime";
import { insertOrder, refreshStudioCustomerTotals, takesSeat } from "./bookingCore";
import {
  addToWaitlist,
  bookSeats,
  cancelBookingWithRefund,
  cancelOrderWithRefund,
  cancelWholeSession,
} from "./bookingFlows";
import { insertSession } from "./sessionGeneration";
import { uniquePlaceholderId } from "./studioHandles";

const WEEK_MS = 7 * DAY_MS;

/** The local date of a slot, counted from the Monday of `now`'s week. */
export function slotDate(opts: { now: number; slot: SeedSlot; timeZone: string }): string {
  const monday = startOfWeek(toLocalDate(opts.now, opts.timeZone));
  return addDays({ date: monday, days: opts.slot.week * 7 + opts.slot.weekday - 1 });
}

/** The offering fields a seed entry sets, for a new offering or one being restored. */
function seedOfferingFields(opts: {
  content: SeedOffering;
  studio: Doc<"studios">;
  through: string;
}): WithoutSystemFields<Doc<"offerings">> {
  const content = opts.content;
  // Only a published class repeats; a draft has no sessions yet.
  const isLiveClass = content.weekly !== null && content.status === "published";
  return {
    capacity: content.capacity,
    createdAt: opts.studio.createdAt,
    description: content.description,
    durationMinutes: content.durationMinutes,
    kind: content.kind,
    level: content.level,
    priceOre: content.priceOre,
    scheduledThrough: isLiveClass ? opts.through : null,
    status: content.status,
    studioId: opts.studio._id,
    summary: content.summary,
    tags: [...content.tags],
    title: content.title,
    weekly: content.weekly && { ...content.weekly, timeZone: opts.studio.timeZone },
  };
}

/**
 * Inserts one seeded offering and its sessions, or, given the offering a
 * demo studio already has for it (`existing`), puts it back as seeded and
 * gives it fresh sessions, so its id (and links to it) survive a reset.
 */
export async function insertSeedOffering(
  db: DatabaseWriter,
  opts: {
    content: SeedOffering;
    existing: Doc<"offerings"> | null;
    historyWeeks: number;
    now: number;
    studio: Doc<"studios">;
  },
): Promise<Doc<"offerings">> {
  const content = opts.content;
  const studio = opts.studio;
  const today = toLocalDate(opts.now, studio.timeZone);
  const through = addDays({ date: today, days: SCHEDULE_HORIZON_WEEKS * 7 });
  const fields = seedOfferingFields({ content, studio, through });
  let id: Id<"offerings">;
  if (opts.existing) {
    id = opts.existing._id;
    await db.replace("offerings", id, fields);
  } else {
    id = await db.insert("offerings", fields);
  }
  const offering = (await db.get("offerings", id))!;
  const times: Array<{ localDate: string; startsAt: number }> = [];
  if (content.weekly !== null && fields.scheduledThrough !== null) {
    const from = addDays({ date: startOfWeek(today), days: -opts.historyWeeks * 7 });
    const rule: WeeklyRule = {
      ...content.weekly,
      durationMinutes: content.durationMinutes,
      timeZone: studio.timeZone,
    };
    times.push(...weeklyOccurrences({ from, rule, through }));
  }
  for (const slot of content.dated) {
    const localDate = slotDate({ now: opts.now, slot, timeZone: studio.timeZone });
    const startsAt = zonedToUtc({
      date: localDate,
      time: slot.startLocal,
      timeZone: studio.timeZone,
    });
    times.push({ localDate, startsAt });
  }
  for (const time of times) {
    await insertSession(db, {
      endsAt: time.startsAt + content.durationMinutes * MINUTE_MS,
      localDate: time.localDate,
      location: null,
      offering,
      startsAt: time.startsAt,
      studio,
    });
  }
  return offering;
}

/** The studio settings a seed sets: everything the coach can change in Settings. */
export function seedStudioSettings(content: SeedStudio) {
  return {
    about: content.about,
    accent: content.accent,
    bookingState: content.bookingState,
    cancellationWindowHours: content.cancellationWindowHours,
    contact: content.contact,
    currency: content.currency,
    defaultLocale: content.defaultLocale,
    feeBasisPoints: content.feeBasisPoints,
    handle: content.handle,
    languages: [...content.languages],
    location: content.location,
    name: content.name,
    tagline: content.tagline,
    theme: content.theme,
    timeZone: content.timeZone,
  } satisfies Partial<Doc<"studios">>;
}

/** The page content a seed sets. */
function seedPageContent(content: SeedStudio) {
  return {
    bio: content.page.bio,
    faq: [...content.page.faq],
    highlights: [...content.page.highlights],
    testimonials: [...content.page.testimonials],
  } satisfies Partial<Doc<"studioPages">>;
}

/** Every handle a seed gives its studio, oldest first, the current one last. */
async function insertSeedHandles(
  db: DatabaseWriter,
  opts: { content: SeedStudio; studio: Doc<"studios"> },
): Promise<void> {
  const createdAt = opts.studio.createdAt;
  for (const [index, handle] of opts.content.previousHandles.entries()) {
    await db.insert("studioHandles", {
      createdAt: createdAt + index * DAY_MS,
      handle,
      isCurrent: false,
      studioId: opts.studio._id,
    });
  }
  if (opts.content.handle !== null) {
    await db.insert("studioHandles", {
      createdAt: createdAt + opts.content.previousHandles.length * DAY_MS + WEEK_MS,
      handle: opts.content.handle,
      isCurrent: true,
      studioId: opts.studio._id,
    });
  }
}

/**
 * Step 1 of a new demo studio (`studios.isDemo`): the studio with its page,
 * owner and handles (old ones redirecting). Its offerings, sessions and
 * clients come from the reset (`demoReset.ts`), which every new demo
 * studio gets straight away.
 */
export async function createSeedStudio(
  db: DatabaseWriter,
  opts: { content: SeedStudio; now: number; ownerUserId: string },
): Promise<Doc<"studios">> {
  const content = opts.content;
  const random = seededRandom(`${content.name}:placeholder`);
  const createdAt = opts.now - (content.historyWeeks + 4) * WEEK_MS;
  const studioId = await db.insert("studios", {
    ...seedStudioSettings(content),
    createdAt,
    isDemo: true,
    live: false,
    placeholderId: await uniquePlaceholderId(db, random),
  });
  const studio = (await db.get("studios", studioId))!;
  await db.insert("studioPages", { ...seedPageContent(content), studioId, updatedAt: createdAt });
  await db.insert("studioMembers", {
    createdAt,
    role: "owner",
    studioId,
    userId: opts.ownerUserId,
  });
  await insertSeedHandles(db, { content, studio });
  return studio;
}

/**
 * Puts a demo studio's settings, page and handles back as seeded: whatever
 * its coach (or a visitor trying things out) changed. The id, owner,
 * placeholder id and `live` stay; booking stays as the reset left it until
 * the reset finishes.
 */
export async function restoreSeedStudio(
  db: DatabaseWriter,
  opts: { content: SeedStudio; now: number; studio: Doc<"studios"> },
): Promise<Doc<"studios">> {
  const content = opts.content;
  const { bookingState: _restoredLast, ...settings } = seedStudioSettings(content);
  await db.patch("studios", opts.studio._id, { ...settings, isShowcase: undefined });
  // Every studio is made with its page.
  const page = (await db
    .query("studioPages")
    .withIndex("by_studioId", (q) => q.eq("studioId", opts.studio._id))
    .unique())!;
  await db.patch("studioPages", page._id, { ...seedPageContent(content), updatedAt: opts.now });
  // A demo studio has a handful of handles at most.
  const handles = await db
    .query("studioHandles")
    .withIndex("by_studioId", (q) => q.eq("studioId", opts.studio._id))
    .take(50);
  for (const handle of handles) {
    await db.delete("studioHandles", handle._id);
  }
  const studio = (await db.get("studios", opts.studio._id))!;
  await insertSeedHandles(db, { content, studio });
  return studio;
}

/**
 * Step 2: the offerings with their sessions (weekly classes from
 * `historyWeeks` ago to the horizon), reusing the studio's offerings that
 * match a seed entry by title, and the clients. Expects a studio with no
 * sessions or clients: a new one, or one the reset has just wiped.
 */
export async function seedCatalogue(
  db: DatabaseWriter,
  opts: { content: SeedStudio; now: number; studio: Doc<"studios"> },
): Promise<void> {
  const content = opts.content;
  const studioId = opts.studio._id;
  const existing = await db
    .query("offerings")
    .withIndex("by_studioId_and_status", (q) => q.eq("studioId", studioId))
    .take(200);
  for (const offering of content.offerings) {
    await insertSeedOffering(db, {
      content: offering,
      existing: existing.find((candidate) => sameTitle(candidate.title, offering.title)) ?? null,
      historyWeeks: content.historyWeeks,
      now: opts.now,
      studio: opts.studio,
    });
  }
  const customerRandom = seededRandom(`${content.name}:customers`);
  for (const customer of content.customers) {
    const joinedAt =
      opts.now - customer.joinedWeeksAgo * WEEK_MS - Math.floor(customerRandom() * 4) * DAY_MS;
    await db.insert("customers", {
      bookingCount: 0,
      createdAt: Math.min(joinedAt, opts.now - HOUR_MS),
      email: customer.email,
      lastVisitAt: null,
      lifetimeValueOre: 0,
      locale: customer.locale,
      marketingConsentAt: customer.marketingConsent ? joinedAt : null,
      name: customer.name,
      notes: customer.notes,
      studioId,
      userId: null,
    });
  }
}

/** Whether an offering still carries a seed entry's title (how seeds find their offerings). */
export function sameTitle(a: SeedOffering["title"], b: SeedOffering["title"]): boolean {
  return a.en === b.en && a.sv === b.sv;
}

type SeedClient = { doc: Doc<"customers">; seed: SeedCustomer };

/** This studio's customers joined with their seed entries (for regularity and groups). */
async function seedClients(
  db: DatabaseWriter,
  opts: { content: SeedStudio; studioId: Id<"studios"> },
): Promise<Array<SeedClient>> {
  const docs = await db
    .query("customers")
    .withIndex("by_studioId_and_name", (q) => q.eq("studioId", opts.studioId))
    .take(500);
  const byEmail = new Map(docs.map((doc) => [doc.email, doc]));
  return opts.content.customers.map((seed) => ({ doc: byEmail.get(seed.email)!, seed }));
}

function inAudience(opts: { client: SeedClient; offering: SeedOffering }): boolean {
  return (
    opts.offering.audience === "everyone" ||
    opts.client.seed.groups.includes(opts.offering.audience)
  );
}

/** `count` clients, regulars more likely (weighted sampling without replacement). */
function pickClients(opts: {
  candidates: ReadonlyArray<SeedClient>;
  count: number;
  random: () => number;
}): Array<SeedClient> {
  return opts.candidates
    .map((client) => ({
      client,
      key: opts.random() ** (1 / Math.max(client.seed.regularity, 0.05)),
    }))
    .toSorted((a, b) => b.key - a.key)
    .slice(0, Math.max(0, opts.count))
    .map((entry) => entry.client);
}

function cardOrSwish(random: () => number): "card" | "swish" {
  return random() < 0.55 ? "swish" : "card";
}

/** Upcoming bookings taper off: most people book within a fortnight. */
const UPCOMING_TAPER = [1, 0.8, 0.45, 0.2];

type SeedContext = {
  clients: Array<SeedClient>;
  content: SeedOffering;
  now: number;
  offering: Doc<"offerings">;
  random: () => number;
  scenarios: SeedStudio["scenarios"];
  studio: Doc<"studios">;
};

/** Seats one client in one drop-in or PT session, past or upcoming. */
async function seedDropIn(
  db: DatabaseWriter,
  opts: { client: SeedClient; context: SeedContext; session: Doc<"sessions"> },
): Promise<boolean> {
  const { context, session } = opts;
  const random = context.random;
  const isPast = session.startsAt <= context.now;
  const bookedAt = Math.max(
    opts.client.doc.createdAt,
    isPast ? session.startsAt - (1 + random() * 6) * DAY_MS : context.now - random() * 6 * DAY_MS,
  );
  const payOnSite = !isPast && random() < context.scenarios.payOnSiteRate;
  const order = await insertOrder(db, {
    createdAt: bookedAt,
    customerId: opts.client.doc._id,
    offeringId: context.offering._id,
    paidAt: payOnSite ? null : bookedAt,
    paymentMethod: payOnSite ? "on_site" : cardOrSwish(random),
    status: payOnSite ? "pending" : "paid",
    studio: context.studio,
    totalOre: context.offering.priceOre,
  });
  let status: Doc<"bookings">["status"] = "confirmed";
  let cancelledAt: number | null = null;
  if (isPast) {
    const roll = random();
    if (roll < context.scenarios.clientCancellationRate) {
      status = "cancelled";
      const early = random() < 0.5;
      cancelledAt = session.startsAt - (early ? 2 * DAY_MS : 3 * HOUR_MS);
      // Inside the window the client got their money back; too late, they didn't.
      await db.patch("orders", order._id, {
        cancelledAt,
        refundedOre: early ? order.totalOre : 0,
        status: early ? "refunded" : "paid",
      });
    } else if (roll < context.scenarios.clientCancellationRate + context.scenarios.noShowRate) {
      status = "noShow";
    } else {
      status = "attended";
    }
  }
  await db.insert("bookings", {
    cancelledAt,
    cancelledBy: status === "cancelled" ? "client" : null,
    createdAt: bookedAt,
    customerId: opts.client.doc._id,
    offeringId: context.offering._id,
    orderId: order._id,
    priceOre: context.offering.priceOre,
    sessionId: session._id,
    startsAt: session.startsAt,
    status,
    studioId: context.studio._id,
  });
  return takesSeat(status);
}

async function seedDropInSessions(
  db: DatabaseWriter,
  opts: { context: SeedContext; sessions: Array<Doc<"sessions">> },
): Promise<void> {
  const { context } = opts;
  const random = context.random;
  for (const session of opts.sessions) {
    const isPast = session.startsAt <= context.now;
    const weeksAhead = Math.floor((session.startsAt - context.now) / WEEK_MS);
    const share = isPast
      ? context.content.fill.past + (random() - 0.5) * 0.3
      : context.content.fill.upcoming * (UPCOMING_TAPER[weeksAhead] ?? 0) * (0.85 + random() * 0.3);
    const count = Math.min(session.capacity, Math.round(session.capacity * Math.max(0, share)));
    const candidates = context.clients.filter(
      (client) =>
        inAudience({ client, offering: context.content }) &&
        client.doc.createdAt < Math.min(session.startsAt, context.now),
    );
    let seated = 0;
    for (const client of pickClients({ candidates, count, random })) {
      if (await seedDropIn(db, { client, context, session })) {
        seated += 1;
      }
    }
    if (seated > 0) {
      await db.patch("sessions", session._id, { bookedCount: seated });
    }
  }
}

/** Enrols clients in a course: one order each, a seat in every session. */
async function seedCourse(
  db: DatabaseWriter,
  opts: { context: SeedContext; sessions: Array<Doc<"sessions">> },
): Promise<void> {
  const { context, sessions } = opts;
  const random = context.random;
  // Every seeded course has its dates.
  const first = sessions[0]!;
  const started = first.startsAt <= context.now;
  const share = started ? context.content.fill.past : context.content.fill.upcoming;
  const count = Math.round(first.capacity * share);
  const candidates = context.clients.filter(
    (client) =>
      inAudience({ client, offering: context.content }) &&
      client.doc.createdAt < Math.min(first.startsAt, context.now),
  );
  const shares = splitPrice({ parts: sessions.length, totalOre: context.offering.priceOre });
  const seats = new Map(sessions.map((session) => [session._id, 0]));
  for (const client of pickClients({ candidates, count, random })) {
    const bookedAt = Math.min(
      context.now - HOUR_MS,
      Math.max(client.doc.createdAt, first.startsAt - (3 + random() * 22) * DAY_MS),
    );
    const payOnSite = !started && random() < context.scenarios.payOnSiteRate;
    const order = await insertOrder(db, {
      createdAt: bookedAt,
      customerId: client.doc._id,
      offeringId: context.offering._id,
      paidAt: payOnSite ? null : bookedAt,
      paymentMethod: payOnSite ? "on_site" : cardOrSwish(random),
      status: payOnSite ? "pending" : "paid",
      studio: context.studio,
      totalOre: context.offering.priceOre,
    });
    for (const [index, session] of sessions.entries()) {
      const isPast = session.startsAt <= context.now;
      await db.insert("bookings", {
        cancelledAt: null,
        cancelledBy: null,
        createdAt: bookedAt,
        customerId: client.doc._id,
        offeringId: context.offering._id,
        orderId: order._id,
        priceOre: shares[index]!,
        sessionId: session._id,
        startsAt: session.startsAt,
        status: isPast
          ? random() < context.scenarios.noShowRate
            ? "noShow"
            : "attended"
          : "confirmed",
        studioId: context.studio._id,
      });
      seats.set(session._id, (seats.get(session._id) ?? 0) + 1);
    }
  }
  for (const session of sessions) {
    await db.patch("sessions", session._id, { bookedCount: seats.get(session._id) ?? 0 });
  }
}

/**
 * Step 2 for one offering: its bookings, on sessions with none yet (the
 * reset has just wiped them). Returns false for a draft, which has no
 * sessions.
 */
export async function seedOfferingBookings(
  db: DatabaseWriter,
  opts: { content: SeedStudio; now: number; offeringKey: string; studio: Doc<"studios"> },
): Promise<boolean> {
  const seed = seedOffering({ content: opts.content, key: opts.offeringKey });
  const offering = await findSeedOffering(db, { content: seed, studio: opts.studio });
  if (offering.status === "draft") {
    return false;
  }
  const sessions = await db
    .query("sessions")
    .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
      q.eq("studioId", opts.studio._id).eq("offeringId", offering._id),
    )
    .take(400);
  const context: SeedContext = {
    clients: await seedClients(db, { content: opts.content, studioId: opts.studio._id }),
    content: seed,
    now: opts.now,
    offering,
    random: seededRandom(`${opts.content.name}:${seed.key}`),
    scenarios: opts.content.scenarios,
    studio: opts.studio,
  };
  if (offering.kind === "course") {
    await seedCourse(db, { context, sessions });
  } else {
    await seedDropInSessions(db, { context, sessions });
  }
  return true;
}

function seedOffering(opts: { content: SeedStudio; key: string }): SeedOffering {
  const seed = opts.content.offerings.find((offering) => offering.key === opts.key);
  if (!seed) {
    throw new Error(`No seed offering "${opts.key}" in ${opts.content.name}.`);
  }
  return seed;
}

/** The offering made from a seed entry, found by its title. */
async function findSeedOffering(
  db: DatabaseWriter,
  opts: { content: SeedOffering; studio: Doc<"studios"> },
): Promise<Doc<"offerings">> {
  const offerings = await db
    .query("offerings")
    .withIndex("by_studioId_and_status", (q) => q.eq("studioId", opts.studio._id))
    .take(200);
  return offerings.find((offering) => sameTitle(offering.title, opts.content.title))!;
}

type ScenarioContext = {
  clients: Array<SeedClient>;
  content: SeedStudio;
  now: number;
  random: () => number;
  studio: Doc<"studios">;
};

async function scenarioOffering(
  db: DatabaseWriter,
  opts: { context: ScenarioContext; key: string },
): Promise<Doc<"offerings">> {
  return await findSeedOffering(db, {
    content: seedOffering({ content: opts.context.content, key: opts.key }),
    studio: opts.context.studio,
  });
}

async function sessionsOf(
  db: DatabaseWriter,
  opts: { from: number; offering: Doc<"offerings"> },
): Promise<Array<Doc<"sessions">>> {
  return await db
    .query("sessions")
    .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
      q
        .eq("studioId", opts.offering.studioId)
        .eq("offeringId", opts.offering._id)
        .gt("startsAt", opts.from),
    )
    .take(100);
}

/** The coach's sick day: the class closest to `weeksAgo` is cancelled and refunded. */
async function seedCancelledSession(
  db: DatabaseWriter,
  opts: {
    context: ScenarioContext;
    scenario: NonNullable<SeedScenarios["cancelledSession"]>;
  },
): Promise<void> {
  const offering = await scenarioOffering(db, {
    context: opts.context,
    key: opts.scenario.offeringKey,
  });
  const target = opts.context.now - opts.scenario.weeksAgo * WEEK_MS;
  const [session] = await sessionsOf(db, { from: target - WEEK_MS / 2, offering });
  await cancelWholeSession(db, {
    at: session!.startsAt - 5 * HOUR_MS,
    reason: opts.scenario.reason,
    session: session!,
  });
}

/** Paid drop-in bookings the coach cancelled a day ahead with half the price back. */
async function seedPartialBookingRefunds(
  db: DatabaseWriter,
  opts: { context: ScenarioContext; count: number },
): Promise<void> {
  const context = opts.context;
  const bookings = await db
    .query("bookings")
    .withIndex("by_studioId_and_startsAt", (q) =>
      q
        .eq("studioId", context.studio._id)
        .gte("startsAt", context.now - 6 * WEEK_MS)
        .lt("startsAt", context.now - 2 * WEEK_MS),
    )
    .take(1000);
  const dropIns = new Set(
    (
      await db
        .query("offerings")
        .withIndex("by_studioId_and_status", (q) => q.eq("studioId", context.studio._id))
        .take(200)
    )
      .filter((offering) => offering.kind === "class")
      .map((offering) => offering._id),
  );
  // Past drop-ins are all paid by card or Swish; attended ones still hold a seat.
  const picked = bookings
    .filter((booking) => booking.status === "attended" && dropIns.has(booking.offeringId))
    .slice(0, opts.count);
  for (const booking of picked) {
    await cancelBookingWithRefund(db, {
      at: booking.startsAt - DAY_MS,
      booking,
      cancelledBy: "coach",
      refund: { amountOre: Math.round(booking.priceOre / 2), kind: "partial" },
    });
  }
}

/** A course client who left halfway: the sessions left are cancelled and refunded. */
async function seedPartialCourseRefund(
  db: DatabaseWriter,
  opts: { context: ScenarioContext; offeringKey: string },
): Promise<void> {
  const context = opts.context;
  const offering = await scenarioOffering(db, { context, key: opts.offeringKey });
  const [next] = await sessionsOf(db, { from: context.now, offering });
  const [booking] = await sessionBookings(db, next!);
  const order = (await db.get("orders", booking!.orderId))!;
  const at = context.now - DAY_MS;
  const unused = (
    await db
      .query("bookings")
      .withIndex("by_studioId_and_orderId", (q) =>
        q.eq("studioId", context.studio._id).eq("orderId", order._id),
      )
      .take(100)
  )
    .filter((seat) => seat.startsAt > at)
    .reduce((sum, seat) => sum + seat.priceOre, 0);
  await cancelOrderWithRefund(db, {
    at,
    cancelledBy: "coach",
    order,
    refund: order.paidAt === null ? { kind: "none" } : { amountOre: unused, kind: "partial" },
  });
}

async function sessionBookings(
  db: DatabaseWriter,
  session: Doc<"sessions">,
): Promise<Array<Doc<"bookings">>> {
  return await db
    .query("bookings")
    .withIndex("by_studioId_and_sessionId", (q) =>
      q.eq("studioId", session.studioId).eq("sessionId", session._id),
    )
    .take(500);
}

/**
 * Fills `sessions` (one class session, or every session of a course) to
 * capacity with clients from the offering's audience, then queues
 * `waiting` more.
 */
async function seedFullWithQueue(
  db: DatabaseWriter,
  opts: {
    context: ScenarioContext;
    offeringKey: string;
    queueOnCourse: boolean;
    waiting: number;
  },
): Promise<void> {
  const context = opts.context;
  const seed = seedOffering({ content: context.content, key: opts.offeringKey });
  const offering = await scenarioOffering(db, { context, key: opts.offeringKey });
  const upcoming = (await sessionsOf(db, { from: context.now, offering })).filter(
    (session) => session.status === "scheduled",
  );
  const sessions = opts.queueOnCourse ? upcoming : upcoming.slice(0, 1);
  const first = sessions[0]!;
  const booked = new Set((await sessionBookings(db, first)).map((booking) => booking.customerId));
  const clients = pickClients({
    candidates: context.clients.filter(
      (client) => !booked.has(client.doc._id) && inAudience({ client, offering: seed }),
    ),
    count: context.clients.length,
    random: context.random,
  });
  const free = Math.min(...sessions.map((session) => session.capacity - session.bookedCount));
  for (const client of clients.slice(0, free)) {
    const at = context.now - (1 + context.random() * 4) * DAY_MS;
    await bookSeats(db, {
      at,
      customerId: client.doc._id,
      offering,
      payment: { method: cardOrSwish(context.random), paidAt: at },
      sessions,
      studio: context.studio,
    });
  }
  for (const client of clients.slice(free, free + opts.waiting)) {
    await addToWaitlist(db, {
      at: context.now - context.random() * DAY_MS,
      customerId: client.doc._id,
      offering,
      session: opts.queueOnCourse ? null : first,
    });
  }
}

/**
 * Step 3: the moments that make the history look lived in, then every
 * customer's totals, on a studio the reset has just wiped.
 */
export async function seedScenarios(
  db: DatabaseWriter,
  opts: { content: SeedStudio; now: number; studio: Doc<"studios"> },
): Promise<void> {
  const context: ScenarioContext = {
    clients: await seedClients(db, { content: opts.content, studioId: opts.studio._id }),
    content: opts.content,
    now: opts.now,
    random: seededRandom(`${opts.content.name}:scenarios`),
    studio: opts.studio,
  };
  const scenarios = opts.content.scenarios;
  if (scenarios.cancelledSession) {
    await seedCancelledSession(db, { context, scenario: scenarios.cancelledSession });
  }
  await seedPartialBookingRefunds(db, { context, count: scenarios.partialBookingRefunds });
  if (scenarios.partialCourseRefund) {
    await seedPartialCourseRefund(db, {
      context,
      offeringKey: scenarios.partialCourseRefund.offeringKey,
    });
  }
  // Queues last: their presence marks the scenarios as done.
  if (scenarios.fullSessionWaitlist) {
    await seedFullWithQueue(db, {
      context,
      offeringKey: scenarios.fullSessionWaitlist.offeringKey,
      queueOnCourse: false,
      waiting: scenarios.fullSessionWaitlist.waiting,
    });
  }
  if (scenarios.soldOutCourseWaitlist) {
    await seedFullWithQueue(db, {
      context,
      offeringKey: scenarios.soldOutCourseWaitlist.offeringKey,
      queueOnCourse: true,
      waiting: scenarios.soldOutCourseWaitlist.waiting,
    });
  }
  await refreshStudioCustomerTotals(db, {
    customerIds: context.clients.map((client) => client.doc._id),
    studio: context.studio,
  });
}
