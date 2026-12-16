/**
 * The booking domain's state changes, without the "who may" checks that
 * public booking, the coach's actions and the seed each add on top: book
 * seats, cancel a booking, an order or a whole session with a refund, and
 * queue for a full session or course. Every refund is recorded on the order
 * only; nothing calls a payment provider yet.
 */
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseWriter } from "./_generated/server";
import { refundAmount, splitPrice } from "../src/bookingRules";
import type { RefundChoice } from "../src/bookingRules";
import {
  insertBooking,
  insertOrder,
  isQueued,
  nextWaitlistPosition,
  orderBookings,
  releaseSeat,
  settleOrder,
  takesSeat,
} from "./bookingCore";
import type { WaitlistKey } from "./bookingCore";
import { studioError } from "./studioAccess";

export type Payment = {
  method: Doc<"orders">["paymentMethod"];
  /** Null: not paid yet (pay at the studio). */
  paidAt: number | null;
};

export type BookedSeats = {
  bookingIds: Array<Id<"bookings">>;
  order: Doc<"orders">;
};

/**
 * One order for `sessions` (one for a drop-in or PT, every session for a
 * course), with a confirmed seat in each. A course's price is split evenly
 * over its sessions, so cancelling one session refunds its share.
 */
export async function bookSeats(
  db: DatabaseWriter,
  opts: {
    at: number;
    customerId: Id<"customers">;
    offering: Doc<"offerings">;
    payment: Payment;
    sessions: ReadonlyArray<Doc<"sessions">>;
    studio: Doc<"studios">;
  },
): Promise<BookedSeats> {
  const order = await insertOrder(db, {
    createdAt: opts.at,
    customerId: opts.customerId,
    offeringId: opts.offering._id,
    paidAt: opts.payment.paidAt,
    paymentMethod: opts.payment.method,
    status: opts.payment.paidAt === null ? "pending" : "paid",
    studio: opts.studio,
    totalOre: opts.offering.priceOre,
  });
  const shares = splitPrice({ parts: opts.sessions.length, totalOre: opts.offering.priceOre });
  const bookingIds: Array<Id<"bookings">> = [];
  for (const [index, session] of opts.sessions.entries()) {
    bookingIds.push(
      await insertBooking(db, {
        createdAt: opts.at,
        order,
        priceOre: shares[index]!,
        session,
      }),
    );
  }
  return { bookingIds, order };
}

export type RefundResult = { refundedOre: number };

/** Cancels one seat; `full` refunds that seat's share of its order. */
export async function cancelBookingWithRefund(
  db: DatabaseWriter,
  opts: {
    at: number;
    booking: Doc<"bookings">;
    cancelledBy: "client" | "coach";
    refund: RefundChoice;
  },
): Promise<RefundResult> {
  if (!takesSeat(opts.booking.status)) {
    throw studioError("NOT_BOOKABLE", "This booking is already cancelled.");
  }
  const order = (await db.get("orders", opts.booking.orderId))!;
  const amount = refundAmount({ choice: opts.refund, fullOre: opts.booking.priceOre, order });
  if ("error" in amount) {
    throw studioError("REFUND_TOO_LARGE", "The refund is more than the order has left.");
  }
  await releaseSeat(db, { booking: opts.booking, cancelledBy: opts.cancelledBy, now: opts.at });
  await settleOrder(db, { now: opts.at, orderId: order._id, refundOre: amount.amountOre });
  return { refundedOre: amount.amountOre };
}

export type CancelledSeats = RefundResult & { cancelledBookings: number };

/**
 * Cancels the seats of an order that haven't started yet (a whole course,
 * or what is left of it). `full` refunds everything the order still holds;
 * `partial` an amount the coach picks, e.g. the unused sessions' shares.
 */
export async function cancelOrderWithRefund(
  db: DatabaseWriter,
  opts: {
    at: number;
    cancelledBy: "client" | "coach";
    order: Doc<"orders">;
    refund: RefundChoice;
  },
): Promise<CancelledSeats> {
  const remaining = (await orderBookings(db, opts.order)).filter(
    (booking) => takesSeat(booking.status) && booking.startsAt > opts.at,
  );
  if (remaining.length === 0) {
    throw studioError("NOT_BOOKABLE", "Nothing left to cancel on this order.");
  }
  const amount = refundAmount({
    choice: opts.refund,
    fullOre: opts.order.totalOre - opts.order.refundedOre,
    order: opts.order,
  });
  if ("error" in amount) {
    throw studioError("REFUND_TOO_LARGE", "The refund is more than the order has left.");
  }
  for (const booking of remaining) {
    await releaseSeat(db, { booking, cancelledBy: opts.cancelledBy, now: opts.at });
  }
  await settleOrder(db, { now: opts.at, orderId: opts.order._id, refundOre: amount.amountOre });
  return { cancelledBookings: remaining.length, refundedOre: amount.amountOre };
}

/**
 * The coach cancels a whole session: every seat is cancelled and refunded
 * its share, the queue closes, and `icsSequence` is bumped so calendars
 * show the event as cancelled.
 */
export async function cancelWholeSession(
  db: DatabaseWriter,
  opts: { at: number; reason: string; session: Doc<"sessions"> },
): Promise<CancelledSeats> {
  if (opts.session.status === "cancelled") {
    throw studioError("NOT_BOOKABLE", "This session is already cancelled.");
  }
  const bookings = await db
    .query("bookings")
    .withIndex("by_studioId_and_sessionId", (q) =>
      q.eq("studioId", opts.session.studioId).eq("sessionId", opts.session._id),
    )
    .take(500);
  let cancelledBookings = 0;
  let refundedOre = 0;
  for (const booking of bookings) {
    if (!takesSeat(booking.status)) {
      continue;
    }
    const result = await cancelBookingWithRefund(db, {
      at: opts.at,
      booking,
      cancelledBy: "coach",
      refund: { kind: "full" },
    });
    cancelledBookings += 1;
    refundedOre += result.refundedOre;
  }
  const entries = await db
    .query("waitlistEntries")
    .withIndex("by_studioId_and_offeringId_and_sessionId_and_position", (q) =>
      q
        .eq("studioId", opts.session.studioId)
        .eq("offeringId", opts.session.offeringId)
        .eq("sessionId", opts.session._id),
    )
    .take(200);
  for (const entry of entries) {
    if (isQueued(entry)) {
      await db.patch("waitlistEntries", entry._id, { status: "expired" });
    }
  }
  await db.patch("sessions", opts.session._id, {
    bookedCount: 0,
    cancelledAt: opts.at,
    cancelReason: opts.reason,
    icsSequence: opts.session.icsSequence + 1,
    status: "cancelled",
    waitlistCount: 0,
  });
  return { cancelledBookings, refundedOre };
}

/** Puts a customer last in the queue for a session or (`session` null) a course. */
export async function addToWaitlist(
  db: DatabaseWriter,
  opts: {
    at: number;
    customerId: Id<"customers">;
    offering: Doc<"offerings">;
    session: Doc<"sessions"> | null;
  },
): Promise<Doc<"waitlistEntries">> {
  const key: WaitlistKey = {
    offeringId: opts.offering._id,
    sessionId: opts.session?._id ?? null,
    studioId: opts.offering.studioId,
  };
  const position = await nextWaitlistPosition(db, key);
  const id = await db.insert("waitlistEntries", {
    ...key,
    createdAt: opts.at,
    customerId: opts.customerId,
    position,
    status: "waiting",
  });
  if (opts.session) {
    const session = (await db.get("sessions", opts.session._id))!;
    await db.patch("sessions", session._id, { waitlistCount: session.waitlistCount + 1 });
  }
  return (await db.get("waitlistEntries", id))!;
}
