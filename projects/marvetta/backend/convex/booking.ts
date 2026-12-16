/**
 * Public booking, before payments: a client books a session or a whole
 * course with their name and email, pays at the studio (`on_site`), and
 * gets a booking link (`orders.accessToken`) to see, add to their calendar,
 * or cancel inside the studio's window. Stripe Checkout replaces the
 * `on_site` order in a later milestone; the rest stays. Payment and the
 * client's emails go through `bookingEffectsFor` (`demoGuards.ts`), so a
 * demo studio never charges or mails anyone.
 */
import { wrapDatabaseWriter } from "convex-helpers/server/rowLevelSecurity";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { DatabaseReader, DatabaseWriter, MutationCtx } from "./_generated/server";
import { cancellableUntil, spotsLeft } from "../src/bookingRules";
import {
  findOrCreateCustomer,
  normalizeBookingCustomer,
  orderBookings,
  refreshCustomerTotals,
  scheduledCourseSessions,
  takesSeat,
  waitingEntries,
} from "./bookingCore";
import { addToWaitlist, bookSeats, cancelOrderWithRefund } from "./bookingFlows";
import { DEMO_BOOKINGS_PER_EMAIL, bookingEffectsFor, isDemoStudio } from "./demoGuards";
import type { BookingEffects } from "./demoGuards";
import { visitorRowsSince } from "./demoReset";
import { supportedLocaleValidator } from "./i18n";
import {
  publicOfferingValidator,
  publicStudioValidator,
  toPublicOffering,
  toPublicStudio,
} from "./publicDto";
import { DENY_BY_DEFAULT, studioError, tenantRules } from "./studioAccess";
import {
  bookingCustomerValidator,
  bookingStatusValidator,
  currencyValidator,
  locationValidator,
  orderStatusValidator,
  paymentMethodValidator,
  sessionStatusValidator,
} from "./validators";
import type { BookingCustomer } from "./validators";

export const cancellationStateValidator = v.union(
  v.literal("allowed"),
  v.literal("windowPassed"),
  v.literal("courseStarted"),
  v.literal("nothingToCancel"),
);

export const bookingViewValidator = v.object({
  /** Whether the client may cancel from the link now, and until when. */
  cancellation: v.object({
    state: cancellationStateValidator,
    until: v.union(v.number(), v.null()),
  }),
  customer: v.object({ email: v.string(), locale: supportedLocaleValidator, name: v.string() }),
  offering: publicOfferingValidator,
  order: v.object({
    _id: v.id("orders"),
    createdAt: v.number(),
    currency: currencyValidator,
    paidAt: v.union(v.number(), v.null()),
    paymentMethod: paymentMethodValidator,
    refundedOre: v.number(),
    status: orderStatusValidator,
    totalOre: v.number(),
  }),
  /** One per booked session, in date order: everything an `.ics` event needs. */
  sessions: v.array(
    v.object({
      bookingId: v.id("bookings"),
      bookingStatus: bookingStatusValidator,
      cancelReason: v.union(v.string(), v.null()),
      endsAt: v.number(),
      icsSequence: v.number(),
      localDate: v.string(),
      /** The session's own location, else the studio's. */
      location: v.union(locationValidator, v.null()),
      sessionId: v.id("sessions"),
      sessionStatus: sessionStatusValidator,
      startsAt: v.number(),
      timeZone: v.string(),
    }),
  ),
  studio: publicStudioValidator,
  /** The booking link's token: `/{slug}/booking/{token}`. */
  token: v.string(),
});
export type BookingView = Infer<typeof bookingViewValidator>;

type CancellationState = BookingView["cancellation"];

function cancellationState(opts: {
  bookings: Array<Doc<"bookings">>;
  now: number;
  studio: Doc<"studios">;
}): CancellationState {
  const seats = opts.bookings.filter((booking) => takesSeat(booking.status));
  const upcoming = seats.filter((booking) => booking.startsAt > opts.now);
  if (upcoming.length === 0) {
    return { state: "nothingToCancel", until: null };
  }
  if (upcoming.length < seats.length) {
    // Part of a course has happened: clients can't cancel the rest themselves.
    return { state: "courseStarted", until: null };
  }
  const until = cancellableUntil({
    startsAt: Math.min(...upcoming.map((booking) => booking.startsAt)),
    windowHours: opts.studio.cancellationWindowHours,
  });
  return { state: opts.now <= until ? "allowed" : "windowPassed", until };
}

async function bookingView(
  db: DatabaseReader,
  opts: { now: number; order: Doc<"orders"> },
): Promise<BookingView> {
  const order = opts.order;
  const [studio, customer, offering, bookings] = await Promise.all([
    db.get("studios", order.studioId),
    db.get("customers", order.customerId),
    db.get("offerings", order.offeringId),
    orderBookings(db, order),
  ]);
  const sessions: BookingView["sessions"] = [];
  for (const booking of bookings) {
    const session = (await db.get("sessions", booking.sessionId))!;
    sessions.push({
      bookingId: booking._id,
      bookingStatus: booking.status,
      cancelReason: session.cancelReason,
      endsAt: session.endsAt,
      icsSequence: session.icsSequence,
      localDate: session.localDate,
      location: session.location ?? studio!.location,
      sessionId: session._id,
      sessionStatus: session.status,
      startsAt: session.startsAt,
      timeZone: session.timeZone,
    });
  }
  sessions.sort((a, b) => a.startsAt - b.startsAt);
  return {
    cancellation: cancellationState({ bookings, now: opts.now, studio: studio! }),
    customer: { email: customer!.email, locale: customer!.locale, name: customer!.name },
    offering: toPublicOffering({ course: null, offering: offering! }),
    order: {
      _id: order._id,
      createdAt: order.createdAt,
      currency: order.currency,
      paidAt: order.paidAt,
      paymentMethod: order.paymentMethod,
      refundedOre: order.refundedOre,
      status: order.status,
      totalOre: order.totalOre,
    },
    sessions,
    studio: toPublicStudio(studio!),
    token: order.accessToken,
  };
}

async function orderByToken(db: DatabaseReader, token: string): Promise<Doc<"orders"> | null> {
  if (!token) {
    return null;
  }
  return await db
    .query("orders")
    .withIndex("by_accessToken", (q) => q.eq("accessToken", token))
    .unique();
}

/** Refuses booking on a paused studio. */
function requireBookingOpen(studio: Doc<"studios">): void {
  if (studio.bookingState === "paused") {
    throw studioError("BOOKING_PAUSED", "Booking is paused for this studio.");
  }
}

type BookingTarget = {
  /** The studio's rows only, under the tenant row rules. */
  db: DatabaseWriter;
  /** How to take payment and whom to tell: never for real at a demo studio. */
  effects: BookingEffects;
  offering: Doc<"offerings">;
  studio: Doc<"studios">;
};

/** The published offering and its open studio, with a db scoped to that studio. */
async function bookingTarget(
  ctx: MutationCtx,
  offeringId: Id<"offerings">,
): Promise<BookingTarget> {
  const offering = await ctx.db.get("offerings", offeringId);
  if (offering?.status !== "published") {
    throw studioError("NOT_FOUND", "No such offering.");
  }
  const studio = (await ctx.db.get("studios", offering.studioId))!;
  requireBookingOpen(studio);
  const db = wrapDatabaseWriter(ctx, ctx.db, tenantRules(studio._id), DENY_BY_DEFAULT);
  return { db, effects: bookingEffectsFor(studio), offering, studio };
}

async function hasSeat(
  db: DatabaseReader,
  opts: { customerId: Id<"customers">; session: Doc<"sessions"> },
): Promise<boolean> {
  const bookings = await db
    .query("bookings")
    .withIndex("by_studioId_and_sessionId", (q) =>
      q.eq("studioId", opts.session.studioId).eq("sessionId", opts.session._id),
    )
    .take(500);
  return bookings.some(
    (booking) => booking.customerId === opts.customerId && takesSeat(booking.status),
  );
}

async function prepareCustomer(
  target: BookingTarget,
  opts: { customer: BookingCustomer; now: number },
): Promise<Doc<"customers">> {
  return await findOrCreateCustomer(target.db, {
    customer: normalizeBookingCustomer(opts.customer),
    now: opts.now,
    studioId: target.studio._id,
  });
}

/**
 * At a demo studio, one email gets {@link DEMO_BOOKINGS_PER_EMAIL} bookings
 * between two resets, cancelled ones included.
 */
async function requireUnderDemoLimit(
  ctx: MutationCtx,
  opts: { customer: Doc<"customers">; target: BookingTarget },
): Promise<void> {
  if (!isDemoStudio(opts.target.studio)) {
    return;
  }
  const since = await visitorRowsSince(ctx.db, opts.target.studio._id);
  const orders = await opts.target.db
    .query("orders")
    .withIndex("by_studioId_and_customerId", (q) =>
      q.eq("studioId", opts.target.studio._id).eq("customerId", opts.customer._id),
    )
    .order("desc")
    .take(200);
  const made = orders.filter((order) => order.createdAt > since).length;
  if (made >= DEMO_BOOKINGS_PER_EMAIL) {
    throw studioError(
      "DEMO_LIMIT_REACHED",
      `This demo takes ${DEMO_BOOKINGS_PER_EMAIL} bookings per email a day.`,
    );
  }
}

/**
 * Books one drop-in class or PT session, paid at the studio. Creates or
 * reuses the studio's customer for the email. The result has everything
 * the confirmation screen and the `.ics` file need.
 */
export const bookSession = mutation({
  args: { customer: bookingCustomerValidator, sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    const now = Date.now();
    const found = await ctx.db.get("sessions", args.sessionId);
    if (!found) {
      throw studioError("NOT_FOUND", "No such session.");
    }
    const target = await bookingTarget(ctx, found.offeringId);
    if (target.offering.kind === "course") {
      throw studioError("NOT_BOOKABLE", "Book the whole course instead.");
    }
    if (found.status !== "scheduled" || found.startsAt <= now) {
      throw studioError("NOT_BOOKABLE", "This session can't be booked any more.");
    }
    if (spotsLeft(found) === 0) {
      throw studioError("SESSION_FULL", "This session is full; join the waiting list.");
    }
    const customer = await prepareCustomer(target, { customer: args.customer, now });
    if (await hasSeat(target.db, { customerId: customer._id, session: found })) {
      throw studioError("ALREADY_BOOKED", "You're already booked on this session.");
    }
    await requireUnderDemoLimit(ctx, { customer, target });
    const booked = await bookSeats(target.db, {
      at: now,
      customerId: customer._id,
      offering: target.offering,
      payment: target.effects.payment,
      sessions: [found],
      studio: target.studio,
    });
    await refreshCustomerTotals(target.db, customer);
    await target.effects.notifyClient(ctx, { kind: "booked", orderId: booked.order._id });
    return await bookingView(target.db, { now, order: booked.order });
  },
  returns: bookingViewValidator,
});

/**
 * Books every session of a course as one order, paid at the studio.
 * Enrolment closes when the first session starts.
 */
export const bookCourse = mutation({
  args: { customer: bookingCustomerValidator, offeringId: v.id("offerings") },
  handler: async (ctx, args) => {
    const now = Date.now();
    const target = await bookingTarget(ctx, args.offeringId);
    if (target.offering.kind !== "course") {
      throw studioError("NOT_BOOKABLE", "Only courses are booked as a whole.");
    }
    const sessions = await scheduledCourseSessions(target.db, target.offering);
    const first = sessions[0];
    if (!first) {
      throw studioError("NOT_BOOKABLE", "This course has no sessions yet.");
    }
    if (first.startsAt <= now) {
      throw studioError("COURSE_STARTED", "This course has already started.");
    }
    if (sessions.some((session) => spotsLeft(session) === 0)) {
      throw studioError("SESSION_FULL", "This course is full; join the waiting list.");
    }
    const customer = await prepareCustomer(target, { customer: args.customer, now });
    if (await hasSeat(target.db, { customerId: customer._id, session: first })) {
      throw studioError("ALREADY_BOOKED", "You're already booked on this course.");
    }
    await requireUnderDemoLimit(ctx, { customer, target });
    const booked = await bookSeats(target.db, {
      at: now,
      customerId: customer._id,
      offering: target.offering,
      payment: target.effects.payment,
      sessions,
      studio: target.studio,
    });
    await refreshCustomerTotals(target.db, customer);
    await target.effects.notifyClient(ctx, { kind: "booked", orderId: booked.order._id });
    return await bookingView(target.db, { now, order: booked.order });
  },
  returns: bookingViewValidator,
});

/**
 * Queues for a full session (`sessionId`) or a full course (`sessionId`
 * null). The coach promotes people from the queue when a seat frees up.
 */
export const joinWaitlist = mutation({
  args: {
    customer: bookingCustomerValidator,
    offeringId: v.id("offerings"),
    sessionId: v.union(v.id("sessions"), v.null()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const target = await bookingTarget(ctx, args.offeringId);
    let session: Doc<"sessions"> | null = null;
    let seats: Array<Doc<"sessions">>;
    if (args.sessionId === null) {
      if (target.offering.kind !== "course") {
        throw studioError("NOT_BOOKABLE", "Queue for a session of this class instead.");
      }
      seats = await scheduledCourseSessions(target.db, target.offering);
    } else {
      session = await target.db.get("sessions", args.sessionId);
      if (session?.offeringId !== target.offering._id || target.offering.kind === "course") {
        throw studioError("NOT_FOUND", "No such session.");
      }
      seats = session.status === "scheduled" ? [session] : [];
    }
    const first = seats[0];
    if (!first || first.startsAt <= now) {
      throw studioError("NOT_BOOKABLE", "This can't be queued for any more.");
    }
    if (seats.every((seat) => spotsLeft(seat) > 0)) {
      throw studioError("SPOTS_LEFT", "There are spots left; book instead.");
    }
    const customer = await prepareCustomer(target, { customer: args.customer, now });
    const queue = await waitingEntries(target.db, {
      offeringId: target.offering._id,
      sessionId: args.sessionId,
      studioId: target.studio._id,
    });
    if (queue.some((entry) => entry.customerId === customer._id)) {
      throw studioError("ALREADY_ON_WAITLIST", "You're already on the waiting list.");
    }
    if (await hasSeat(target.db, { customerId: customer._id, session: first })) {
      throw studioError("ALREADY_BOOKED", "You're already booked.");
    }
    const entry = await addToWaitlist(target.db, {
      at: now,
      customerId: customer._id,
      offering: target.offering,
      session,
    });
    await target.effects.notifyClient(ctx, { entryId: entry._id, kind: "waitlisted" });
    return { entryId: entry._id, place: queue.length + 1 };
  },
  returns: v.object({
    entryId: v.id("waitlistEntries"),
    /** 1 = next in line. */
    place: v.number(),
  }),
});

/** The booking behind a booking link, or null for an unknown token. */
export const byToken = query({
  args: { now: v.number(), token: v.string() },
  handler: async (ctx, args) => {
    const order = await orderByToken(ctx.db, args.token);
    return order ? await bookingView(ctx.db, { now: args.now, order }) : null;
  },
  returns: v.union(bookingViewValidator, v.null()),
});

/**
 * The client cancels from their booking link: the whole order (a session,
 * or a course that hasn't started), up to the studio's cancellation window
 * before the first session. Whatever was paid is refunded in full.
 */
export const cancel = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const now = Date.now();
    const order = await orderByToken(ctx.db, args.token);
    if (!order) {
      throw studioError("NOT_FOUND", "No such booking.");
    }
    const studio = (await ctx.db.get("studios", order.studioId))!;
    const db = wrapDatabaseWriter(ctx, ctx.db, tenantRules(studio._id), DENY_BY_DEFAULT);
    const bookings = await orderBookings(db, order);
    const state = cancellationState({ bookings, now, studio });
    if (state.state === "windowPassed") {
      throw studioError(
        "CANCELLATION_WINDOW_PASSED",
        `Cancellation closes ${studio.cancellationWindowHours} hours before the start.`,
      );
    }
    if (state.state !== "allowed") {
      throw studioError("NOT_BOOKABLE", "This booking can't be cancelled from the link.");
    }
    await cancelOrderWithRefund(db, {
      at: now,
      cancelledBy: "client",
      order,
      refund: { kind: "full" },
    });
    await refreshCustomerTotals(db, { _id: order.customerId, studioId: order.studioId });
    await bookingEffectsFor(studio).notifyClient(ctx, { kind: "cancelled", orderId: order._id });
    const updated = (await db.get("orders", order._id))!;
    return await bookingView(db, { now, order: updated });
  },
  returns: bookingViewValidator,
});
