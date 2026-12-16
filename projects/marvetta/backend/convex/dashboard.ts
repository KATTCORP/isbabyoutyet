/**
 * The coach's dashboard numbers, in the studio's time zone: revenue this
 * month and last, bookings this week, attendance and fill over the past
 * eight weeks, today's sessions and new clients this month.
 */
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { DatabaseReader } from "./_generated/server";
import {
  DAY_MS,
  addDays,
  startOfLocalDay,
  startOfMonth,
  startOfWeek,
  toLocalDate,
} from "../src/zonedTime";

import { takesSeat } from "./bookingCore";
import { scheduleRowValidator } from "./schedule";
import { studioQuery } from "./studioAccess";
import { currencyValidator } from "./validators";

const TRAILING_WEEKS = 8;
const MAX_ROWS = 5000;

/** Paid minus refunded for orders paid in [from, to). */
async function revenueOre(
  db: DatabaseReader,
  opts: { from: number; studioId: Id<"studios">; to: number },
): Promise<number> {
  const orders = await db
    .query("orders")
    .withIndex("by_studioId_and_paidAt", (q) =>
      q.eq("studioId", opts.studioId).gte("paidAt", opts.from).lt("paidAt", opts.to),
    )
    .take(MAX_ROWS);
  return orders.reduce((sum, order) => sum + order.totalOre - order.refundedOre, 0);
}

/** A share in 0–1, or null when there is nothing to divide. */
function ratio(opts: { part: number; whole: number }): number | null {
  return opts.whole === 0 ? null : opts.part / opts.whole;
}

export const stats = studioQuery({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const studioId = ctx.studio._id;
    const timeZone = ctx.studio.timeZone;
    const today = toLocalDate(args.now, timeZone);
    const at = (date: string) => startOfLocalDay({ date, timeZone });
    const thisMonth = at(startOfMonth({ date: today, months: 0 }));
    const lastMonth = at(startOfMonth({ date: today, months: -1 }));
    const nextMonth = at(startOfMonth({ date: today, months: 1 }));
    const weekStart = startOfWeek(today);
    const trailingFrom = args.now - TRAILING_WEEKS * 7 * DAY_MS;

    const [thisMonthOre, lastMonthOre] = await Promise.all([
      revenueOre(ctx.db, { from: thisMonth, studioId, to: nextMonth }),
      revenueOre(ctx.db, { from: lastMonth, studioId, to: thisMonth }),
    ]);

    const weekBookings = await ctx.db
      .query("bookings")
      .withIndex("by_studioId_and_startsAt", (q) =>
        q
          .eq("studioId", studioId)
          .gte("startsAt", at(weekStart))
          .lt("startsAt", at(addDays({ date: weekStart, days: 7 }))),
      )
      .take(MAX_ROWS);

    const pastBookings = await ctx.db
      .query("bookings")
      .withIndex("by_studioId_and_startsAt", (q) =>
        q.eq("studioId", studioId).gte("startsAt", trailingFrom).lt("startsAt", args.now),
      )
      .take(MAX_ROWS);
    const attended = pastBookings.filter((booking) => booking.status === "attended").length;
    const noShows = pastBookings.filter((booking) => booking.status === "noShow").length;

    // Fill is about group sessions; one-to-one PT slots would skew it.
    const pastSessions = (
      await ctx.db
        .query("sessions")
        .withIndex("by_studioId_and_startsAt", (q) =>
          q.eq("studioId", studioId).gte("startsAt", trailingFrom).lt("startsAt", args.now),
        )
        .take(MAX_ROWS)
    ).filter((session) => session.status === "scheduled" && session.kind !== "pt");

    const todaySessions = await ctx.db
      .query("sessions")
      .withIndex("by_studioId_and_startsAt", (q) =>
        q
          .eq("studioId", studioId)
          .gte("startsAt", at(today))
          .lt("startsAt", at(addDays({ date: today, days: 1 }))),
      )
      .take(100);
    const todayRows = [];
    for (const session of todaySessions) {
      const offering = (await ctx.db.get("offerings", session.offeringId))!;
      todayRows.push({
        offering: {
          _id: offering._id,
          kind: offering.kind,
          priceOre: offering.priceOre,
          title: offering.title,
        },
        session,
      });
    }

    const newClients = await ctx.db
      .query("customers")
      .withIndex("by_studioId_and_createdAt", (q) =>
        q.eq("studioId", studioId).gte("createdAt", thisMonth).lt("createdAt", nextMonth),
      )
      .take(MAX_ROWS);

    return {
      attendanceRate: ratio({ part: attended, whole: attended + noShows }),
      bookingsThisWeek: weekBookings.filter((booking) => takesSeat(booking.status)).length,
      currency: ctx.studio.currency,
      fillRate: ratio({
        part: pastSessions.reduce((sum, session) => sum + session.bookedCount, 0),
        whole: pastSessions.reduce((sum, session) => sum + session.capacity, 0),
      }),
      newClientsThisMonth: newClients.length,
      revenue: { lastMonthOre, thisMonthOre },
      today: todayRows,
    };
  },
  returns: v.object({
    /** Attended ÷ (attended + no-shows) over the past 8 weeks; null before any. */
    attendanceRate: v.union(v.number(), v.null()),
    /** Seats booked in sessions this week (Monday–Sunday). */
    bookingsThisWeek: v.number(),
    currency: currencyValidator,
    /** Booked ÷ capacity of group sessions held in the past 8 weeks. */
    fillRate: v.union(v.number(), v.null()),
    newClientsThisMonth: v.number(),
    /** Paid minus refunded, by the month the order was paid. */
    revenue: v.object({ lastMonthOre: v.number(), thisMonthOre: v.number() }),
    /** Today's sessions, cancelled ones included. */
    today: v.array(scheduleRowValidator),
  }),
});
