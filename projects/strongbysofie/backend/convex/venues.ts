/**
 * Where the classes are. Sofie enters each venue once (`/admin/venues`,
 * "Platser") and every course points at one by `venueId`, so editing a
 * venue moves every course at it: the site, the booking pages, the emails
 * and the calendar files all read the venue through {@link courseVenue}.
 *
 * Exactly one venue is the default once there is any: the first one added
 * is, `setDefault` moves it, and it can't be deleted. A new course gets it
 * unless it names another, which is how "all classes are in the same
 * place" needs no typing at all.
 */
import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import { MALMO_MUAY_THAI } from "../src/courses";
import type { CourseVenue } from "../src/courses";
import { sameVenue, trimmedVenue, venueProblems } from "../src/venues";
import type { VenueAdminError, VenueRejection } from "../src/venues";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { courseVenueValidator } from "./courseValidators";

/** More than Sofie will ever train at; lists stop here. */
const MAX_VENUES = 100;

type DbCtx = Pick<QueryCtx, "db">;

/** A venue row as courses, emails and calendars show it. */
export function venueOf(row: Doc<"venues">): CourseVenue {
  return { address: row.address, city: row.city, name: row.name };
}

/** The default venue: what new courses get. `null` until a venue exists. */
export async function defaultVenue(ctx: DbCtx) {
  return await ctx.db
    .query("venues")
    .withIndex("by_isDefault", (q) => q.eq("isDefault", true))
    .first();
}

/** Every venue, the default first, then by name. */
export async function listVenueRows(ctx: DbCtx) {
  const rows = await ctx.db.query("venues").take(MAX_VENUES);
  return rows.toSorted(
    (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, "sv"),
  );
}

/** What a course row says about its venue: `venueId`, or a legacy row's own copy. */
type VenuedCourse = Pick<Doc<"courses">, "venue" | "venueId">;

/**
 * The id of the venue a course is at: its own, or the default for a row
 * saved before venues were shared (or whose venue is gone). `null` only
 * while there is no venue at all.
 */
export async function courseVenueId(ctx: DbCtx, course: VenuedCourse) {
  const own = course.venueId === undefined ? null : await ctx.db.get("venues", course.venueId);
  return own?._id ?? (await defaultVenue(ctx))?._id ?? null;
}

/**
 * Where a course is, as everything that shows a course reads it: its venue
 * row as it is now. A row saved before venues were shared, read before
 * `migrations.linkCourseVenues` has run, shows its own copy; with neither,
 * the default venue, and with no venue at all, Malmö Muay Thai.
 */
export async function courseVenue(ctx: DbCtx, course: VenuedCourse): Promise<CourseVenue> {
  const own = course.venueId === undefined ? null : await ctx.db.get("venues", course.venueId);
  if (own) {
    return venueOf(own);
  }
  if (course.venue !== undefined) {
    return course.venue;
  }
  const fallback = await defaultVenue(ctx);
  return fallback ? venueOf(fallback) : MALMO_MUAY_THAI;
}

/**
 * The venue a course is saved with: the one `choice` names if it exists,
 * the default for `null`. `null` when there is no such venue (or none at
 * all), which a save refuses with `VENUE_MISSING`.
 */
export async function chosenVenueId(
  ctx: DbCtx,
  choice: Id<"venues"> | null,
): Promise<Id<"venues"> | null> {
  if (choice === null) {
    return (await defaultVenue(ctx))?._id ?? null;
  }
  return (await ctx.db.get("venues", choice))?._id ?? null;
}

/** How many live courses are at a venue. Deleted ones fall back to the default once it is gone. */
async function liveCoursesAt(ctx: DbCtx, venueId: Id<"venues">) {
  const courses = await ctx.db
    .query("courses")
    .withIndex("by_venueId", (q) => q.eq("venueId", venueId))
    .collect();
  return courses.filter((course) => course.deletedAt === null).length;
}

function rejectVenue(venue: CourseVenue) {
  const problems = venueProblems(venue);
  if (problems.length > 0) {
    const rejection: VenueRejection = { code: "VENUE_REJECTED", problems: [...problems] };
    throw new ConvexError(rejection);
  }
}

function adminError(error: VenueAdminError): never {
  throw new ConvexError(error);
}

/**
 * Adds a venue after the rules (`venueProblems`), without the admin check
 * (the seed, the migration). The first venue becomes the default.
 */
export async function insertVenue(ctx: MutationCtx, venue: CourseVenue) {
  rejectVenue(venue);
  const isDefault = (await defaultVenue(ctx)) === null;
  return await ctx.db.insert("venues", {
    ...trimmedVenue(venue),
    isDefault,
    updatedAt: Date.now(),
  });
}

/** The venue that is `venue` as written, added (the default if it is the first) when there is none. */
export async function ensureVenue(ctx: MutationCtx, venue: CourseVenue) {
  const existing = (await listVenueRows(ctx)).find((row) => sameVenue(venueOf(row), venue));
  return existing?._id ?? (await insertVenue(ctx, venue));
}

/** A venue as admins and the MCP server see it: the row and how many live courses are at it. */
export const adminVenueValidator = courseVenueValidator.extend({
  _id: v.id("venues"),
  courses: v.number(),
  isDefault: v.boolean(),
  updatedAt: v.number(),
});

export type AdminVenue = Infer<typeof adminVenueValidator>;

/** Every venue, the default first, each with how many live courses are at it. */
export async function adminVenues(ctx: DbCtx): Promise<Array<AdminVenue>> {
  const rows = await listVenueRows(ctx);
  return await Promise.all(
    rows.map(async (row) => ({
      _id: row._id,
      address: row.address,
      city: row.city,
      courses: await liveCoursesAt(ctx, row._id),
      isDefault: row.isDefault,
      name: row.name,
      updatedAt: row.updatedAt,
    })),
  );
}

/**
 * The default venue, for the home page and its structured data. `null`
 * until a venue exists. No sign-in needed: it is on every course page anyway.
 */
export const getDefault = query({
  args: {},
  handler: async (ctx) => {
    const row = await defaultVenue(ctx);
    return row ? venueOf(row) : null;
  },
  returns: v.union(courseVenueValidator, v.null()),
});

/** Admins: every venue, the default first, with its number of courses. `null` for anyone else. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    return await adminVenues(ctx);
  },
  returns: v.union(v.array(adminVenueValidator), v.null()),
});

async function requireVenue(ctx: DbCtx, id: Id<"venues">) {
  const row = await ctx.db.get("venues", id);
  return row ?? adminError({ code: "VENUE_NOT_FOUND" });
}

/**
 * Admins: add a venue. The first one becomes the default. Throws a
 * `VenueRejection` for an empty (or over-long) name, address or city.
 */
export const create = mutation({
  args: { venue: courseVenueValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await insertVenue(ctx, args.venue);
  },
  returns: v.id("venues"),
});

/**
 * Admins: change a venue's name, address or city. Every course at it
 * follows at once, on the site, the booking pages, in emails sent from now
 * on and in calendar files. Receipts already issued don't name a venue.
 */
export const update = mutation({
  args: { id: v.id("venues"), venue: courseVenueValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireVenue(ctx, args.id);
    rejectVenue(args.venue);
    await ctx.db.patch("venues", args.id, { ...trimmedVenue(args.venue), updatedAt: Date.now() });
    return null;
  },
  returns: v.null(),
});

/** Admins: make a venue the default, the one new courses get. */
export const setDefault = mutation({
  args: { id: v.id("venues") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const row = await requireVenue(ctx, args.id);
    if (row.isDefault) {
      return null;
    }
    const now = Date.now();
    const current = await ctx.db
      .query("venues")
      .withIndex("by_isDefault", (q) => q.eq("isDefault", true))
      .collect();
    for (const previous of current) {
      await ctx.db.patch("venues", previous._id, { isDefault: false, updatedAt: now });
    }
    await ctx.db.patch("venues", row._id, { isDefault: true, updatedAt: now });
    return null;
  },
  returns: v.null(),
});

/**
 * Admins: delete a venue. Refused (`VenueAdminError`) while a live course
 * is at it (`VENUE_IN_USE`, with how many) and for the default
 * (`VENUE_IS_DEFAULT`), so there is always one once there was any. A
 * deleted course still at it shows the default from then on.
 */
export const remove = mutation({
  args: { id: v.id("venues") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const row = await requireVenue(ctx, args.id);
    const courses = await liveCoursesAt(ctx, row._id);
    if (courses > 0) {
      adminError({ code: "VENUE_IN_USE", courses });
    }
    if (row.isDefault) {
      adminError({ code: "VENUE_IS_DEFAULT" });
    }
    await ctx.db.delete("venues", row._id);
    return null;
  },
  returns: v.null(),
});
