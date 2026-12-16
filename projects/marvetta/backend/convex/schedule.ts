/**
 * The coach's schedule: sessions by date range (a week view), past sessions
 * page by page, and one session's roster with its waiting list.
 */
import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader } from "./_generated/server";
import { DAY_MS } from "../src/zonedTime";
import schema from "./schema";
import { getOwn, studioError, studioQuery } from "./studioAccess";
import {
  currencyValidator,
  localizedTextValidator,
  offeringKindValidator,
  orderStatusValidator,
  paymentMethodValidator,
} from "./validators";

const sessionDocValidator = schema.doc("sessions");

export const scheduleRowValidator = v.object({
  offering: v.object({
    _id: v.id("offerings"),
    kind: offeringKindValidator,
    priceOre: v.number(),
    title: localizedTextValidator,
  }),
  session: sessionDocValidator,
});
export type ScheduleRow = Infer<typeof scheduleRowValidator>;

/** Joins sessions to their offerings' titles, reading each offering once. */
async function scheduleRows(
  db: DatabaseReader,
  sessions: Array<Doc<"sessions">>,
): Promise<Array<ScheduleRow>> {
  const offerings = new Map<Id<"offerings">, Doc<"offerings"> | null>();
  const rows: Array<ScheduleRow> = [];
  for (const session of sessions) {
    if (!offerings.has(session.offeringId)) {
      offerings.set(session.offeringId, await db.get("offerings", session.offeringId));
    }
    // Offerings are never deleted, only archived.
    const offering = offerings.get(session.offeringId)!;
    rows.push({
      offering: {
        _id: offering._id,
        kind: offering.kind,
        priceOre: offering.priceOre,
        title: offering.title,
      },
      session,
    });
  }
  return rows;
}

const MAX_RANGE_DAYS = 35;

/**
 * Sessions starting in [`from`, `to`) (at most 35 days, e.g. a week),
 * grouped by local date, with each offering's title. Includes drafts' and
 * archived offerings' sessions and cancelled ones.
 */
export const range = studioQuery({
  args: { from: v.number(), to: v.number() },
  handler: async (ctx, args) => {
    if (args.to <= args.from || args.to - args.from > MAX_RANGE_DAYS * DAY_MS) {
      throw studioError("INVALID_INPUT", `A schedule range is up to ${MAX_RANGE_DAYS} days.`);
    }
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_studioId_and_startsAt", (q) =>
        q.eq("studioId", ctx.studio._id).gte("startsAt", args.from).lt("startsAt", args.to),
      )
      .take(1000);
    const days: Array<{ localDate: string; rows: Array<ScheduleRow> }> = [];
    for (const row of await scheduleRows(ctx.db, sessions)) {
      const day = days.at(-1);
      if (day?.localDate === row.session.localDate) {
        day.rows.push(row);
      } else {
        days.push({ localDate: row.session.localDate, rows: [row] });
      }
    }
    return days;
  },
  returns: v.array(v.object({ localDate: v.string(), rows: v.array(scheduleRowValidator) })),
});

/** Sessions that started before `now`, newest first, a page at a time. */
export const past = studioQuery({
  args: { now: v.number(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("sessions")
      .withIndex("by_studioId_and_startsAt", (q) =>
        q.eq("studioId", ctx.studio._id).lt("startsAt", args.now),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      continueCursor: result.continueCursor,
      isDone: result.isDone,
      page: await scheduleRows(ctx.db, result.page),
    };
  },
  returns: paginationResultValidator(scheduleRowValidator),
});

const rosterEntryValidator = v.object({
  booking: schema.doc("bookings"),
  customer: v.object({
    _id: v.id("customers"),
    email: v.string(),
    name: v.string(),
    notes: v.string(),
  }),
  order: v.object({
    _id: v.id("orders"),
    /** What it was paid in: the studio's currency when it was booked. */
    currency: currencyValidator,
    paidAt: v.union(v.number(), v.null()),
    paymentMethod: paymentMethodValidator,
    refundedOre: v.number(),
    status: orderStatusValidator,
    totalOre: v.number(),
  }),
});

const waitlistRowValidator = v.object({
  customer: v.object({ _id: v.id("customers"), email: v.string(), name: v.string() }),
  entry: schema.doc("waitlistEntries"),
});

/**
 * One session with everyone booked (cancelled bookings included, for the
 * history) and its waiting list. A course session shows the course's queue.
 */
export const session = studioQuery({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    const found = await getOwn(ctx.db, { id: args.sessionId, table: "sessions" });
    const offering = (await ctx.db.get("offerings", found.offeringId))!;
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_studioId_and_sessionId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("sessionId", found._id),
      )
      .take(500);
    const roster = [];
    for (const booking of bookings) {
      const [customer, order] = await Promise.all([
        ctx.db.get("customers", booking.customerId),
        ctx.db.get("orders", booking.orderId),
      ]);
      roster.push({
        booking,
        customer: {
          _id: customer!._id,
          email: customer!.email,
          name: customer!.name,
          notes: customer!.notes,
        },
        order: {
          _id: order!._id,
          currency: order!.currency,
          paidAt: order!.paidAt,
          paymentMethod: order!.paymentMethod,
          refundedOre: order!.refundedOre,
          status: order!.status,
          totalOre: order!.totalOre,
        },
      });
    }
    const entries = await ctx.db
      .query("waitlistEntries")
      .withIndex("by_studioId_and_offeringId_and_sessionId_and_position", (q) =>
        q
          .eq("studioId", ctx.studio._id)
          .eq("offeringId", offering._id)
          .eq("sessionId", offering.kind === "course" ? null : found._id),
      )
      .take(200);
    const waitlist = [];
    for (const entry of entries) {
      const customer = (await ctx.db.get("customers", entry.customerId))!;
      waitlist.push({
        customer: { _id: customer._id, email: customer.email, name: customer.name },
        entry,
      });
    }
    return { offering, roster, session: found, waitlist };
  },
  returns: v.object({
    offering: schema.doc("offerings"),
    roster: v.array(rosterEntryValidator),
    session: sessionDocValidator,
    waitlist: v.array(waitlistRowValidator),
  }),
});
