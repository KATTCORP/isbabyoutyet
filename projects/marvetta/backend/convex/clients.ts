/**
 * The studio's clients: a list with lifetime value, bookings and last visit
 * (kept on the customer row by `refreshCustomerTotals`), one client's
 * history, and the coach's private notes.
 */
import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import schema from "./schema";
import { getOwn, studioError, studioMutation, studioQuery } from "./studioAccess";
import { localizedTextValidator, offeringKindValidator } from "./validators";

const customerDocValidator = schema.doc("customers");

/** Clients by name, or newest first, a page at a time. */
export const list = studioQuery({
  args: {
    order: v.union(v.literal("name"), v.literal("newest")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const customers =
      args.order === "name"
        ? ctx.db
            .query("customers")
            .withIndex("by_studioId_and_name", (q) => q.eq("studioId", ctx.studio._id))
        : ctx.db
            .query("customers")
            .withIndex("by_studioId_and_createdAt", (q) => q.eq("studioId", ctx.studio._id))
            .order("desc");
    const result = await customers.paginate(args.paginationOpts);
    return { continueCursor: result.continueCursor, isDone: result.isDone, page: result.page };
  },
  returns: paginationResultValidator(customerDocValidator),
});

const MAX_HISTORY = 100;

/** One client: their record, booking history (newest first), orders and queue places. */
export const get = studioQuery({
  args: { customerId: v.id("customers") },
  handler: async (ctx, args) => {
    const customer = await getOwn(ctx.db, { id: args.customerId, table: "customers" });
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_studioId_and_customerId_and_startsAt", (q) =>
        q.eq("studioId", ctx.studio._id).eq("customerId", customer._id),
      )
      .order("desc")
      .take(MAX_HISTORY);
    const history = [];
    for (const booking of bookings) {
      const [session, offering] = await Promise.all([
        ctx.db.get("sessions", booking.sessionId),
        ctx.db.get("offerings", booking.offeringId),
      ]);
      history.push({
        booking,
        offering: { _id: offering!._id, kind: offering!.kind, title: offering!.title },
        session: {
          _id: session!._id,
          localDate: session!.localDate,
          startsAt: session!.startsAt,
          status: session!.status,
          timeZone: session!.timeZone,
        },
      });
    }
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_studioId_and_customerId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("customerId", customer._id),
      )
      .order("desc")
      .take(MAX_HISTORY);
    const waitlist = await ctx.db
      .query("waitlistEntries")
      .withIndex("by_studioId_and_customerId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("customerId", customer._id),
      )
      .take(MAX_HISTORY);
    return { customer, history, orders, waitlist };
  },
  returns: v.object({
    customer: customerDocValidator,
    history: v.array(
      v.object({
        booking: schema.doc("bookings"),
        offering: v.object({
          _id: v.id("offerings"),
          kind: offeringKindValidator,
          title: localizedTextValidator,
        }),
        session: v.object({
          _id: v.id("sessions"),
          localDate: v.string(),
          startsAt: v.number(),
          status: schema.doc("sessions").fields.status,
          timeZone: v.string(),
        }),
      }),
    ),
    orders: v.array(schema.doc("orders")),
    waitlist: v.array(schema.doc("waitlistEntries")),
  }),
});

const MAX_NOTES_LENGTH = 2000;

/** The coach's private notes on a client (injuries, invoicing, preferences). */
export const updateNotes = studioMutation({
  args: { customerId: v.id("customers"), notes: v.string() },
  handler: async (ctx, args) => {
    const customer = await getOwn(ctx.db, { id: args.customerId, table: "customers" });
    if (args.notes.length > MAX_NOTES_LENGTH) {
      throw studioError("INVALID_INPUT", `Notes are at most ${MAX_NOTES_LENGTH} characters.`);
    }
    await ctx.db.patch("customers", customer._id, { notes: args.notes.trim() });
    return null;
  },
  returns: v.null(),
});
