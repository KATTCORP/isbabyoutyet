/**
 * The studio's clients: a list with lifetime value, bookings and last visit
 * (kept on the customer row by `refreshCustomerTotals`), one client's
 * history, and the coach's private notes.
 */
import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import type { PropertyValidators } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { DatabaseReader } from "./_generated/server";
import schema from "./schema";
import { getOwn, studioError, studioMutation, studioQuery } from "./studioAccess";
import { localizedTextValidator, offeringKindValidator } from "./validators";
import type { LocalizedText } from "./validators";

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

/**
 * Offering titles by id, read once each, for orders and queue places that
 * may name an offering the booking history doesn't reach.
 */
function offeringTitles(db: DatabaseReader) {
  const titles = new Map<Id<"offerings">, Promise<LocalizedText>>();
  return (offeringId: Id<"offerings">) => {
    let title = titles.get(offeringId);
    if (!title) {
      title = db.get("offerings", offeringId).then((offering) => offering!.title);
      titles.set(offeringId, title);
    }
    return title;
  };
}

/** A row's fields plus its offering's title. */
function withOfferingTitle<Fields extends PropertyValidators>(fields: Fields) {
  return v.object({ ...fields, offeringTitle: localizedTextValidator });
}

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
    const titleOf = offeringTitles(ctx.db);
    const orderRows = await ctx.db
      .query("orders")
      .withIndex("by_studioId_and_customerId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("customerId", customer._id),
      )
      .order("desc")
      .take(MAX_HISTORY);
    const waitlistRows = await ctx.db
      .query("waitlistEntries")
      .withIndex("by_studioId_and_customerId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("customerId", customer._id),
      )
      .take(MAX_HISTORY);
    const orders = await Promise.all(
      orderRows.map(async (order) => ({
        ...order,
        offeringTitle: await titleOf(order.offeringId),
      })),
    );
    const waitlist = await Promise.all(
      waitlistRows.map(async (entry) => ({
        ...entry,
        offeringTitle: await titleOf(entry.offeringId),
      })),
    );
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
    /** Each with its offering's title, so the panel never shows an unnamed order. */
    orders: v.array(withOfferingTitle(schema.doc("orders").fields)),
    waitlist: v.array(withOfferingTitle(schema.doc("waitlistEntries").fields)),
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
