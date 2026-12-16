/**
 * Writes shared by public booking, the coach's roster actions and the seed:
 * customers, orders, seats, refunds and the customer's running totals. The
 * callers check who may do what; these keep the counters consistent.
 */
import type { WithoutSystemFields } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader, DatabaseWriter } from "./_generated/server";
import { platformFee, statusAfterRefund } from "../src/bookingRules";
import type { BookingCustomer } from "./validators";
import type { BookingStatus } from "./validators";
import { studioError } from "./studioAccess";

/** Bookings that hold a seat (counted in `sessions.bookedCount`). */
export function takesSeat(status: BookingStatus): boolean {
  return status !== "cancelled";
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 120;
/** The longest address SMTP allows. */
const MAX_EMAIL_LENGTH = 254;

/** Trims and checks the booking form; the email is lowercased. */
export function normalizeBookingCustomer(customer: BookingCustomer): BookingCustomer {
  const name = customer.name.trim();
  const email = customer.email.trim().toLowerCase();
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw studioError("INVALID_INPUT", "Enter your name.");
  }
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    throw studioError("INVALID_INPUT", "Enter a valid email address.");
  }
  return { ...customer, email, name };
}

/**
 * This studio's customer for the email, made on first booking. A returning
 * client keeps their record; ticking marketing consent again keeps the first
 * consent time, and the latest booking's language wins.
 */
export async function findOrCreateCustomer(
  db: DatabaseWriter,
  opts: { customer: BookingCustomer; now: number; studioId: Id<"studios"> },
): Promise<Doc<"customers">> {
  const existing = await db
    .query("customers")
    .withIndex("by_studioId_and_email", (q) =>
      q.eq("studioId", opts.studioId).eq("email", opts.customer.email),
    )
    .unique();
  if (existing) {
    const marketingConsentAt =
      existing.marketingConsentAt ?? (opts.customer.marketingConsent ? opts.now : null);
    await db.patch("customers", existing._id, {
      locale: opts.customer.locale,
      marketingConsentAt,
    });
    return { ...existing, locale: opts.customer.locale, marketingConsentAt };
  }
  const id = await db.insert("customers", {
    bookingCount: 0,
    createdAt: opts.now,
    email: opts.customer.email,
    lastVisitAt: null,
    lifetimeValueOre: 0,
    locale: opts.customer.locale,
    marketingConsentAt: opts.customer.marketingConsent ? opts.now : null,
    name: opts.customer.name,
    notes: "",
    studioId: opts.studioId,
    userId: null,
  });
  const created = await db.get("customers", id);
  return created!;
}

/** A random bearer token for the booking link: 32 characters of base32. */
export function generateAccessToken(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % 32]).join("");
}

export type NewOrder = {
  createdAt: number;
  customerId: Id<"customers">;
  offeringId: Id<"offerings">;
  paidAt: number | null;
  paymentMethod: Doc<"orders">["paymentMethod"];
  status: Doc<"orders">["status"];
  studio: Doc<"studios">;
  totalOre: number;
};

export async function insertOrder(db: DatabaseWriter, order: NewOrder): Promise<Doc<"orders">> {
  const fields: WithoutSystemFields<Doc<"orders">> = {
    accessToken: generateAccessToken(),
    cancelledAt: null,
    createdAt: order.createdAt,
    currency: order.studio.currency,
    customerId: order.customerId,
    offeringId: order.offeringId,
    paidAt: order.paidAt,
    paymentMethod: order.paymentMethod,
    platformFeeOre: platformFee({
      feeBasisPoints: order.studio.feeBasisPoints,
      totalOre: order.totalOre,
    }),
    refundedOre: 0,
    status: order.status,
    studioId: order.studio._id,
    totalOre: order.totalOre,
  };
  // Built here rather than read back: the seed inserts hundreds of orders.
  return { ...fields, _creationTime: Date.now(), _id: await db.insert("orders", fields) };
}

/** Books one confirmed seat: inserts the booking and counts it on the session. */
export async function insertBooking(
  db: DatabaseWriter,
  opts: {
    createdAt: number;
    order: Doc<"orders">;
    priceOre: number;
    session: Doc<"sessions">;
  },
): Promise<Id<"bookings">> {
  const id = await db.insert("bookings", {
    cancelledAt: null,
    cancelledBy: null,
    createdAt: opts.createdAt,
    customerId: opts.order.customerId,
    offeringId: opts.session.offeringId,
    orderId: opts.order._id,
    priceOre: opts.priceOre,
    sessionId: opts.session._id,
    startsAt: opts.session.startsAt,
    status: "confirmed",
    studioId: opts.session.studioId,
  });
  const session = (await db.get("sessions", opts.session._id))!;
  await db.patch("sessions", session._id, { bookedCount: session.bookedCount + 1 });
  return id;
}

/** Cancels a seat-holding booking (callers check) and gives the seat back to the session. */
export async function releaseSeat(
  db: DatabaseWriter,
  opts: { booking: Doc<"bookings">; cancelledBy: "client" | "coach"; now: number },
): Promise<void> {
  await db.patch("bookings", opts.booking._id, {
    cancelledAt: opts.now,
    cancelledBy: opts.cancelledBy,
    status: "cancelled",
  });
  const session = (await db.get("sessions", opts.booking.sessionId))!;
  await db.patch("sessions", session._id, {
    bookedCount: Math.max(0, session.bookedCount - 1),
  });
}

/** Waitlist statuses still in the queue (an offer may come later with email). */
const QUEUED: ReadonlySet<Doc<"waitlistEntries">["status"]> = new Set(["waiting", "offered"]);

export function isQueued(entry: Pick<Doc<"waitlistEntries">, "status">): boolean {
  return QUEUED.has(entry.status);
}

export async function orderBookings(
  db: DatabaseReader,
  order: Pick<Doc<"orders">, "_id" | "studioId">,
): Promise<Array<Doc<"bookings">>> {
  return await db
    .query("bookings")
    .withIndex("by_studioId_and_orderId", (q) =>
      q.eq("studioId", order.studioId).eq("orderId", order._id),
    )
    .take(100);
}

/**
 * Records a refund on the order (no payment provider yet) and settles its
 * status: an unpaid order whose seats are all cancelled becomes `cancelled`.
 */
export async function settleOrder(
  db: DatabaseWriter,
  opts: { now: number; orderId: Id<"orders">; refundOre: number },
): Promise<Doc<"orders">> {
  const order = (await db.get("orders", opts.orderId))!;
  const refundedOre = order.refundedOre + opts.refundOre;
  let status = statusAfterRefund({ ...order, refundedOre });
  const bookings = await orderBookings(db, order);
  const allCancelled = bookings.every((booking) => booking.status === "cancelled");
  if (allCancelled && status === "pending") {
    status = "cancelled";
  }
  const cancelledAt = allCancelled ? (order.cancelledAt ?? opts.now) : order.cancelledAt;
  await db.patch("orders", order._id, { cancelledAt, refundedOre, status });
  return { ...order, cancelledAt, refundedOre, status };
}

/** More bookings or orders than one client could make in years; keeps the read bounded. */
const MAX_CUSTOMER_ROWS = 5000;

/** What `refreshCustomerTotals` keeps on a customer row. */
export type CustomerTotals = Pick<
  Doc<"customers">,
  "bookingCount" | "lastVisitAt" | "lifetimeValueOre"
>;

/**
 * A customer's booking count, lifetime value (paid minus refunded, in the
 * studio's current currency) and last visit, from their bookings (oldest
 * session first) and orders.
 */
export function customerTotals(opts: {
  bookings: ReadonlyArray<Doc<"bookings">>;
  /** The studio's currency; `undefined` if the studio is gone (nothing counts then). */
  currency: Doc<"studios">["currency"] | undefined;
  orders: ReadonlyArray<Doc<"orders">>;
}): CustomerTotals {
  const bookingCount = opts.bookings.filter((booking) => takesSeat(booking.status)).length;
  const lastVisitAt =
    opts.bookings.findLast((booking) => booking.status === "attended")?.startsAt ?? null;
  // In the studio's currency: orders paid before a currency change aren't added in.
  const lifetimeValueOre = opts.orders
    .filter((order) => order.paidAt !== null && order.currency === opts.currency)
    .reduce((sum, order) => sum + order.totalOre - order.refundedOre, 0);
  return { bookingCount, lastVisitAt, lifetimeValueOre };
}

/**
 * Recomputes a customer's booking count, lifetime value (paid minus
 * refunded, in the studio's current currency) and last visit.
 */
export async function refreshCustomerTotals(
  db: DatabaseWriter,
  customer: Pick<Doc<"customers">, "_id" | "studioId">,
): Promise<void> {
  const [studio, bookings, orders] = await Promise.all([
    db.get("studios", customer.studioId),
    db
      .query("bookings")
      .withIndex("by_studioId_and_customerId_and_startsAt", (q) =>
        q.eq("studioId", customer.studioId).eq("customerId", customer._id),
      )
      .take(MAX_CUSTOMER_ROWS),
    db
      .query("orders")
      .withIndex("by_studioId_and_customerId", (q) =>
        q.eq("studioId", customer.studioId).eq("customerId", customer._id),
      )
      .take(MAX_CUSTOMER_ROWS),
  ]);
  await db.patch(
    "customers",
    customer._id,
    customerTotals({ bookings, currency: studio?.currency, orders }),
  );
}

/** Each of `customerIds` with its rows among `rows`, in the order they came. */
function rowsByCustomer<Row extends { customerId: Id<"customers"> }>(opts: {
  customerIds: ReadonlyArray<Id<"customers">>;
  rows: ReadonlyArray<Row>;
}): Map<Id<"customers">, Array<Row>> {
  const groups = new Map(opts.customerIds.map((id): [Id<"customers">, Array<Row>] => [id, []]));
  for (const row of opts.rows) {
    groups.get(row.customerId)?.push(row);
  }
  return groups;
}

/** More rows than a seeded studio has; keeps the seed's one-pass read bounded. */
const MAX_SEEDED_STUDIO_ROWS = 20_000;

/**
 * `refreshCustomerTotals` for many customers of one studio at once, reading
 * the studio's bookings and orders once instead of twice per customer. For
 * the seed, which refreshes every client it made (a studio it just wrote, so
 * small); live paths refresh one customer at a time.
 */
export async function refreshStudioCustomerTotals(
  db: DatabaseWriter,
  opts: { customerIds: ReadonlyArray<Id<"customers">>; studio: Doc<"studios"> },
): Promise<void> {
  const studioId = opts.studio._id;
  const [bookings, orders] = await Promise.all([
    db
      .query("bookings")
      .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
      .take(MAX_SEEDED_STUDIO_ROWS),
    db
      .query("orders")
      .withIndex("by_studioId_and_customerId", (q) => q.eq("studioId", studioId))
      .take(MAX_SEEDED_STUDIO_ROWS),
  ]);
  const bookingsOf = rowsByCustomer({ customerIds: opts.customerIds, rows: bookings });
  const ordersOf = rowsByCustomer({ customerIds: opts.customerIds, rows: orders });
  for (const [customerId, customerBookings] of bookingsOf) {
    await db.patch(
      "customers",
      customerId,
      customerTotals({
        bookings: customerBookings,
        currency: opts.studio.currency,
        orders: ordersOf.get(customerId)!,
      }),
    );
  }
}

/** A queue: a session's, or (`sessionId` null) a whole course's. */
export type WaitlistKey = {
  offeringId: Id<"offerings">;
  sessionId: Id<"sessions"> | null;
  studioId: Id<"studios">;
};

/** The next free place in a session's or a course's queue. */
export async function nextWaitlistPosition(db: DatabaseReader, opts: WaitlistKey): Promise<number> {
  const last = await db
    .query("waitlistEntries")
    .withIndex("by_studioId_and_offeringId_and_sessionId_and_position", (q) =>
      q
        .eq("studioId", opts.studioId)
        .eq("offeringId", opts.offeringId)
        .eq("sessionId", opts.sessionId),
    )
    .order("desc")
    .first();
  return (last?.position ?? 0) + 1;
}

/** Waiting entries in queue order, for a session or (`sessionId` null) a course. */
export async function waitingEntries(
  db: DatabaseReader,
  opts: WaitlistKey,
): Promise<Array<Doc<"waitlistEntries">>> {
  const entries = await db
    .query("waitlistEntries")
    .withIndex("by_studioId_and_offeringId_and_sessionId_and_position", (q) =>
      q
        .eq("studioId", opts.studioId)
        .eq("offeringId", opts.offeringId)
        .eq("sessionId", opts.sessionId),
    )
    .take(200);
  return entries.filter((entry) => entry.status === "waiting");
}

/** A course's sessions in date order (scheduled and cancelled). */
export async function offeringSessions(
  db: DatabaseReader,
  opts: { from: number; limit: number; offering: Pick<Doc<"offerings">, "_id" | "studioId"> },
): Promise<Array<Doc<"sessions">>> {
  return await db
    .query("sessions")
    .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
      q
        .eq("studioId", opts.offering.studioId)
        .eq("offeringId", opts.offering._id)
        .gte("startsAt", opts.from),
    )
    .take(opts.limit);
}

/** A course's sessions that will run (not cancelled), in date order. */
export async function scheduledCourseSessions(
  db: DatabaseReader,
  offering: Pick<Doc<"offerings">, "_id" | "studioId">,
): Promise<Array<Doc<"sessions">>> {
  const sessions = await offeringSessions(db, { from: 0, limit: 60, offering });
  return sessions.filter((session) => session.status === "scheduled");
}
