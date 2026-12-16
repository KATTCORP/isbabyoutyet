/**
 * What the coach does from a session screen: mark attendance, cancel a
 * booking, a course order or the whole session with a refund choice, take
 * someone off the waiting list, and mark a pay-at-the-studio order as paid.
 * Refunds are recorded on the order; no payment provider is called yet.
 */
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { DatabaseWriter } from "./_generated/server";
import { spotsLeft } from "../src/bookingRules";
import {
  orderBookings,
  refreshCustomerTotals,
  scheduledCourseSessions,
  takesSeat,
} from "./bookingCore";
import {
  bookSeats,
  cancelBookingWithRefund,
  cancelOrderWithRefund,
  cancelWholeSession,
} from "./bookingFlows";
import { getOwn, studioError, studioMutation, studioQuery } from "./studioAccess";
import {
  currencyValidator,
  localizedTextValidator,
  offeringKindValidator,
  orderStatusValidator,
  paymentMethodValidator,
  refundChoiceValidator,
} from "./validators";

/** Marks a booking attended or no-show (or back to confirmed, to undo). */
export const setAttendance = studioMutation({
  args: {
    bookingId: v.id("bookings"),
    status: v.union(v.literal("attended"), v.literal("noShow"), v.literal("confirmed")),
  },
  handler: async (ctx, args) => {
    const booking = await getOwn(ctx.db, { id: args.bookingId, table: "bookings" });
    if (!takesSeat(booking.status)) {
      throw studioError("NOT_BOOKABLE", "A cancelled booking has no attendance.");
    }
    await ctx.db.patch("bookings", booking._id, { status: args.status });
    await refreshCustomerTotals(ctx.db, { _id: booking.customerId, studioId: ctx.studio._id });
    return null;
  },
  returns: v.null(),
});

const refundResultValidator = v.object({ refundedOre: v.number() });

/**
 * Cancels one booking. `full` refunds the booking's share of its order (a
 * drop-in's price, or one course session's share), `partial` the amount
 * given, `none` nothing.
 */
export const cancelBooking = studioMutation({
  args: { bookingId: v.id("bookings"), refund: refundChoiceValidator },
  handler: async (ctx, args) => {
    const booking = await getOwn(ctx.db, { id: args.bookingId, table: "bookings" });
    const result = await cancelBookingWithRefund(ctx.db, {
      at: Date.now(),
      booking,
      cancelledBy: "coach",
      refund: args.refund,
    });
    await refreshCustomerTotals(ctx.db, { _id: booking.customerId, studioId: ctx.studio._id });
    return result;
  },
  returns: refundResultValidator,
});

/**
 * Cancels what is left of an order, e.g. a course client who drops out:
 * every seat that hasn't started. `full` refunds all the order still holds;
 * `partial` lets the coach refund, say, only the unused sessions.
 */
export const cancelOrder = studioMutation({
  args: { orderId: v.id("orders"), refund: refundChoiceValidator },
  handler: async (ctx, args) => {
    const order = await getOwn(ctx.db, { id: args.orderId, table: "orders" });
    const result = await cancelOrderWithRefund(ctx.db, {
      at: Date.now(),
      cancelledBy: "coach",
      order,
      refund: args.refund,
    });
    await refreshCustomerTotals(ctx.db, { _id: order.customerId, studioId: ctx.studio._id });
    return result;
  },
  returns: v.object({ cancelledBookings: v.number(), refundedOre: v.number() }),
});

/**
 * One order as "cancel the rest" shows it: whose it is, what for, its
 * money, and the seats that haven't started yet (soonest first, each with
 * its share), so the coach can refund just the unused sessions.
 */
export const orderToCancel = studioQuery({
  args: { now: v.number(), orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const found = await getOwn(ctx.db, { id: args.orderId, table: "orders" });
    const [customer, offering, bookings] = await Promise.all([
      ctx.db.get("customers", found.customerId),
      ctx.db.get("offerings", found.offeringId),
      orderBookings(ctx.db, found),
    ]);
    const seats = bookings.filter((booking) => takesSeat(booking.status));
    const remaining = seats
      .filter((booking) => booking.startsAt > args.now)
      .toSorted((a, b) => a.startsAt - b.startsAt);
    const sessions = await Promise.all(
      remaining.map(async (booking) => (await ctx.db.get("sessions", booking.sessionId))!),
    );
    return {
      customer: { _id: customer!._id, name: customer!.name },
      offering: { _id: offering!._id, kind: offering!.kind, title: offering!.title },
      order: {
        _id: found._id,
        currency: found.currency,
        paidAt: found.paidAt,
        paymentMethod: found.paymentMethod,
        refundedOre: found.refundedOre,
        status: found.status,
        totalOre: found.totalOre,
      },
      remaining: remaining.map((booking, index) => ({
        bookingId: booking._id,
        localDate: sessions[index]!.localDate,
        priceOre: booking.priceOre,
        sessionId: booking.sessionId,
        startsAt: booking.startsAt,
        timeZone: sessions[index]!.timeZone,
      })),
      /** Seats still held, started or not (attended and no-shows count). */
      seatCount: seats.length,
    };
  },
  returns: v.object({
    customer: v.object({ _id: v.id("customers"), name: v.string() }),
    offering: v.object({
      _id: v.id("offerings"),
      kind: offeringKindValidator,
      title: localizedTextValidator,
    }),
    order: v.object({
      _id: v.id("orders"),
      currency: currencyValidator,
      paidAt: v.union(v.number(), v.null()),
      paymentMethod: paymentMethodValidator,
      refundedOre: v.number(),
      status: orderStatusValidator,
      totalOre: v.number(),
    }),
    remaining: v.array(
      v.object({
        bookingId: v.id("bookings"),
        localDate: v.string(),
        priceOre: v.number(),
        sessionId: v.id("sessions"),
        startsAt: v.number(),
        timeZone: v.string(),
      }),
    ),
    seatCount: v.number(),
  }),
});

const MAX_REASON_LENGTH = 500;

/**
 * Cancels a whole session (a sick day): everyone booked is refunded their
 * share, the queue closes, and calendars get the cancellation.
 */
export const cancelSession = studioMutation({
  args: { reason: v.string(), sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    const session = await getOwn(ctx.db, { id: args.sessionId, table: "sessions" });
    const reason = args.reason.trim();
    if (reason.length > MAX_REASON_LENGTH) {
      throw studioError("INVALID_INPUT", `Keep the reason under ${MAX_REASON_LENGTH} characters.`);
    }
    const booked = await ctx.db
      .query("bookings")
      .withIndex("by_studioId_and_sessionId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("sessionId", session._id),
      )
      .take(500);
    const result = await cancelWholeSession(ctx.db, { at: Date.now(), reason, session });
    for (const customerId of new Set(booked.map((booking) => booking.customerId))) {
      await refreshCustomerTotals(ctx.db, { _id: customerId, studioId: ctx.studio._id });
    }
    return result;
  },
  returns: v.object({ cancelledBookings: v.number(), refundedOre: v.number() }),
});

/** The sessions a waiting-list entry would be booked into, if there is room. */
async function promotionSessions(
  db: DatabaseWriter,
  opts: { entry: Doc<"waitlistEntries">; now: number; offering: Doc<"offerings"> },
): Promise<Array<Doc<"sessions">>> {
  const sessions =
    opts.entry.sessionId === null
      ? await scheduledCourseSessions(db, opts.offering)
      : [(await db.get("sessions", opts.entry.sessionId))!].filter(
          (session) => session.status === "scheduled",
        );
  const first = sessions[0];
  if (!first || first.startsAt <= opts.now) {
    throw studioError("NOT_BOOKABLE", "This has already started or was cancelled.");
  }
  if (sessions.some((session) => spotsLeft(session) === 0)) {
    throw studioError("SESSION_FULL", "There is no free seat yet.");
  }
  return sessions;
}

/**
 * Books someone from the waiting list into the free seat (every session,
 * for a course queue), paid at the studio. Their booking link is in the
 * result for the "you're in" message.
 */
export const promoteFromWaitlist = studioMutation({
  args: { entryId: v.id("waitlistEntries") },
  handler: async (ctx, args) => {
    const entry = await getOwn(ctx.db, { id: args.entryId, table: "waitlistEntries" });
    if (entry.status !== "waiting" && entry.status !== "offered") {
      throw studioError("NOT_BOOKABLE", "This entry is no longer waiting.");
    }
    const now = Date.now();
    const offering = (await ctx.db.get("offerings", entry.offeringId))!;
    const sessions = await promotionSessions(ctx.db, { entry, now, offering });
    const booked = await bookSeats(ctx.db, {
      at: now,
      customerId: entry.customerId,
      offering,
      payment: { method: "on_site", paidAt: null },
      sessions,
      studio: ctx.studio,
    });
    await ctx.db.patch("waitlistEntries", entry._id, { status: "promoted" });
    if (entry.sessionId !== null) {
      const session = (await ctx.db.get("sessions", entry.sessionId))!;
      await ctx.db.patch("sessions", session._id, {
        waitlistCount: Math.max(0, session.waitlistCount - 1),
      });
    }
    await refreshCustomerTotals(ctx.db, { _id: entry.customerId, studioId: ctx.studio._id });
    return { orderId: booked.order._id, token: booked.order.accessToken };
  },
  returns: v.object({ orderId: v.id("orders"), token: v.string() }),
});

/** Records that a pay-at-the-studio order has been paid. */
export const markOrderPaid = studioMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await getOwn(ctx.db, { id: args.orderId, table: "orders" });
    if (order.status !== "pending") {
      throw studioError("NOT_BOOKABLE", "Only unpaid orders can be marked paid.");
    }
    await ctx.db.patch("orders", order._id, { paidAt: Date.now(), status: "paid" });
    await refreshCustomerTotals(ctx.db, { _id: order.customerId, studioId: ctx.studio._id });
    return null;
  },
  returns: v.null(),
});
