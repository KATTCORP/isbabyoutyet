import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import type { PublicCourseStatus } from "../src/courses";
import { courseProblems, courseSlug, pastCourseProblems } from "../src/courseRules";
import type { CourseFields, CourseProblem, CourseStatus } from "../src/courseRules";
import { stockholmDate } from "../src/timeZone";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { findPublicCourseByRef, recordSlugChange, slugForSave, slugTaken } from "./courseSlugs";
import { sessionsWithSpotsLeft, spotsPerSession, spotsTakenBySession } from "./courseSpots";
import {
  courseFieldsValidator,
  courseKindValidator,
  coursePatchValidator,
  coursePriceValidator,
  courseSessionValidator,
  courseStatusValidator,
  courseVenueChoiceValidator,
  courseVenueValidator,
  localizedValidator,
  publicCourseValidator,
  spotsPerSessionValidator,
} from "./courseValidators";
import schema from "./schema";
import { chosenVenueId, courseVenue, courseVenueId } from "./venues";

/**
 * More than Sofie will ever run at once; lists stop here instead of reading
 * an unbounded table.
 */
const MAX_LISTED_COURSES = 200;

/** What a rejected `create` / `update` throws, as `ConvexError` data. */
export type CourseRejection = {
  code: "COURSE_REJECTED";
  problems: Array<CourseProblem>;
};

function isPublicStatus(status: CourseStatus): status is PublicCourseStatus {
  return status !== "draft";
}

/** Live (not deleted) courses, earliest start first. */
export async function listLiveCourses(ctx: Pick<QueryCtx, "db">) {
  return await ctx.db
    .query("courses")
    .withIndex("by_deletedAt_and_startDate", (q) => q.eq("deletedAt", null))
    .take(MAX_LISTED_COURSES);
}

/**
 * A stored course as the public site sees it (`PublicCourse`), with the
 * places left on each session day; `null` for drafts.
 */
async function toPublicCourse(
  ctx: Pick<QueryCtx, "db">,
  course: Doc<"courses">,
): Promise<Infer<typeof publicCourseValidator> | null> {
  const status = course.status;
  if (!isPublicStatus(status)) {
    return null;
  }
  const taken = await spotsTakenBySession(ctx, course);
  return {
    id: course._id,
    kind: course.kind,
    // Cheapest first, as `PublicCourse` promises.
    prices: course.prices.toSorted((a, b) => a.amountSek - b.amountSek),
    sessions: sessionsWithSpotsLeft({ course, taken }),
    slug: course.slug,
    spotsPerSession: spotsPerSession(course),
    startDate: course.startDate,
    status,
    summary: course.summary,
    title: course.title,
    venue: await courseVenue(ctx, course),
    weeks: course.weeks,
  };
}

/**
 * Every bookable, full or finished course, earliest start first, each
 * session day with its places left. Empty until Sofie has added a course
 * that isn't a draft. No sign-in needed.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const courses = await listLiveCourses(ctx);
    const listed = await Promise.all(courses.map((course) => toPublicCourse(ctx, course)));
    return listed.flatMap((course) => course ?? []);
  },
  returns: v.array(publicCourseValidator),
});

/**
 * One bookable, full or finished course (the booking page and the calendar
 * routes, `/book/<ref>`, `/calendar/<ref>.ics`) as `PublicCourse`, by `ref`:
 * its id (the permanent link emails use), its slug, or a slug it had before
 * (`findPublicCourseByRef`). The answer's `slug` is the current one, so a
 * page asked for anything else redirects to it. `null` for drafts, deleted
 * courses and anything unknown. No sign-in needed.
 */
export const getPublicByRef = query({
  args: { ref: v.string() },
  handler: async (ctx, args) => {
    const course = await findPublicCourseByRef(ctx, args.ref);
    return course ? await toPublicCourse(ctx, course) : null;
  },
  returns: v.union(publicCourseValidator, v.null()),
});

/** A live (not deleted) course by an id from a client, or `null`. */
export async function getLiveCourse(ctx: Pick<QueryCtx, "db">, id: string) {
  const courseId = ctx.db.normalizeId("courses", id);
  const course = courseId ? await ctx.db.get("courses", courseId) : null;
  return course && course.deletedAt === null ? course : null;
}

/**
 * A course as admins see it: the row, always with `spotsPerSession` (`null`
 * is no limit), with `venueId` (the default venue's for a row saved before
 * venues were shared; `null` only while there is no venue at all) and the
 * venue itself as it is now.
 */
const adminCourseValidator = schema
  .doc("courses")
  .omit("spotsPerSession", "venue", "venueId")
  .extend({
    spotsPerSession: spotsPerSessionValidator,
    venue: courseVenueValidator,
    venueId: v.union(v.id("venues"), v.null()),
  });

async function toAdminCourse(
  ctx: Pick<QueryCtx, "db">,
  course: Doc<"courses">,
): Promise<Infer<typeof adminCourseValidator>> {
  const { venue: _legacyVenue, venueId: _venueId, ...row } = course;
  return {
    ...row,
    spotsPerSession: spotsPerSession(course),
    venue: await courseVenue(ctx, course),
    venueId: await courseVenueId(ctx, course),
  };
}

/** Admins: every live course, drafts included. `null` for anyone else. */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const courses = await listLiveCourses(ctx);
    return await Promise.all(courses.map((course) => toAdminCourse(ctx, course)));
  },
  returns: v.union(v.array(adminCourseValidator), v.null()),
});

/**
 * Admins: one live course, by the id in an `/admin/courses/$courseId` URL.
 * `null` when the id is malformed, the course is missing or deleted, or the
 * caller isn't an admin.
 */
export const get = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const course = await getLiveCourse(ctx, args.id);
    return course ? await toAdminCourse(ctx, course) : null;
  },
  returns: v.union(adminCourseValidator, v.null()),
});

/**
 * A course about to be saved: its venue already resolved (`chosenVenueId`),
 * `null` when the venue it names doesn't exist or there is none at all.
 */
type SavedFields = Omit<CourseFields, "venueId"> & { venueId: Id<"venues"> | null };

/** `VENUE_MISSING` when a course would be saved without a venue. */
function venueMissing(fields: Pick<SavedFields, "venueId">): Array<CourseProblem> {
  return fields.venueId === null ? ["VENUE_MISSING"] : [];
}

/**
 * Every reason `fields` can't be saved: the rules in `courseRules.ts`, a
 * venue that doesn't exist and, for a published course, a slug that is no
 * other course's (`courseSlugs.ts`; a draft's slug holds nothing). Empty
 * when it can.
 */
async function saveProblems(
  ctx: Pick<QueryCtx, "db">,
  opts: { except: Id<"courses"> | null; fields: SavedFields },
) {
  const problems = [...courseProblems(opts.fields), ...venueMissing(opts.fields)];
  const reserved = opts.fields.status !== "draft";
  if (reserved && (await slugTaken(ctx, { courseId: opts.except, slug: opts.fields.slug }))) {
    problems.push("SLUG_TAKEN");
  }
  return problems;
}

function rejectCourse(problems: Array<CourseProblem>): never {
  const rejection: CourseRejection = { code: "COURSE_REJECTED", problems };
  throw new ConvexError(rejection);
}

/** Throws a {@link CourseRejection} unless `fields` can be saved. */
async function assertSavable(
  ctx: Pick<MutationCtx, "db">,
  opts: { except: Id<"courses"> | null; fields: SavedFields },
) {
  const problems = await saveProblems(ctx, opts);
  if (problems.length > 0) {
    rejectCourse(problems);
  }
}

/** Inserts a course after the same checks `create` makes, without the admin check (seed). */
export async function insertCourse(ctx: MutationCtx, fields: Infer<typeof courseFieldsValidator>) {
  await assertSavable(ctx, { except: null, fields });
  return await ctx.db.insert("courses", { ...fields, deletedAt: null, updatedAt: Date.now() });
}

/** The day it is in Stockholm, which decides whether a course is over. */
function today() {
  return stockholmDate(Date.now());
}

/**
 * What `courses.create` takes: every field, `slug: null` to have one made,
 * and `venueId: null` for the default venue.
 */
export const newCourseValidator = courseFieldsValidator
  .omit("slug", "venueId")
  .extend({ slug: v.union(v.string(), v.null()), venueId: courseVenueChoiceValidator });

export type NewCourse = Infer<typeof newCourseValidator>;

/**
 * Every reason `course` can't be created: the course rules, a course that
 * is already over but isn't `closed` (`pastCourseProblems`), and for a
 * given slug on a published course that it is free. A slug that is made
 * (`slug: null`) is always valid and free. Empty when it can be created.
 */
export async function newCourseProblems(ctx: Pick<QueryCtx, "db">, course: NewCourse) {
  const past = pastCourseProblems({ course, today: today() });
  const venueId = await chosenVenueId(ctx, course.venueId);
  if (course.slug === null) {
    return [
      ...past,
      ...courseProblems({ ...course, slug: courseSlug(course) }),
      ...venueMissing({ venueId }),
    ];
  }
  return [
    ...past,
    ...(await saveProblems(ctx, {
      except: null,
      fields: { ...course, slug: course.slug, venueId },
    })),
  ];
}

/**
 * Adds a course once {@link newCourseProblems} finds nothing, making its
 * slug when it has none: what `courses.create` and the MCP server's
 * `create_course` do. Throws a {@link CourseRejection} otherwise.
 */
export async function createCourse(ctx: MutationCtx, course: NewCourse) {
  const problems = await newCourseProblems(ctx, course);
  if (problems.length > 0) {
    rejectCourse(problems);
  }
  const venueId = await chosenVenueId(ctx, course.venueId);
  if (venueId === null) {
    return rejectCourse(["VENUE_MISSING"]);
  }
  const slug = await slugForSave(ctx, { before: null, named: course.slug, next: course });
  return await insertCourse(ctx, { ...course, slug, venueId });
}

/**
 * Admins: add a course. `slug: null` makes its address from the Swedish
 * title and the year it starts (`courseSlug`); a published one is numbered
 * if another course holds that one (`courseSlugs.ts`). A string is used as
 * it is, if it is valid and, for a published course, free.
 * A course that is already over must be `closed` (`PAST_COURSE_NOT_CLOSED`).
 * `venueId: null` puts it at the default venue; a venue that doesn't exist,
 * or none at all, is `VENUE_MISSING`.
 */
export const create = mutation({
  args: { course: newCourseValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await createCourse(ctx, args.course);
  },
  returns: v.id("courses"),
});

async function requireLiveCourse(ctx: Pick<MutationCtx, "db">, id: Id<"courses">) {
  const course = await ctx.db.get("courses", id);
  if (!course || course.deletedAt !== null) {
    throw new ConvexError({ code: "COURSE_NOT_FOUND" });
  }
  return course;
}

/** Some of a course's fields; an omitted key stays as it is. */
export type CoursePatch = Infer<typeof coursePatchValidator>;

/** The patch's keys that say when a course meets or whether it is over. */
const TIMING_KEYS = ["sessions", "startDate", "status", "weeks"] as const;

/**
 * The course `patch` makes of `course`. A patch without `venueId` keeps
 * the course's venue (the default for a row saved before venues were
 * shared); `venueId: null` moves it to the default.
 */
async function patchedFields(
  ctx: Pick<QueryCtx, "db">,
  opts: { course: Doc<"courses">; patch: CoursePatch },
): Promise<SavedFields> {
  const current = opts.course;
  const patch = opts.patch;
  const venueId =
    patch.venueId === undefined
      ? await courseVenueId(ctx, current)
      : await chosenVenueId(ctx, patch.venueId);
  return {
    kind: patch.kind ?? current.kind,
    prices: patch.prices ?? current.prices,
    sessions: patch.sessions ?? current.sessions,
    slug: patch.slug ?? current.slug,
    // `null` in the patch removes the limit; only a missing key keeps it.
    spotsPerSession:
      patch.spotsPerSession === undefined ? spotsPerSession(current) : patch.spotsPerSession,
    startDate: patch.startDate ?? current.startDate,
    status: patch.status ?? current.status,
    summary: patch.summary ?? current.summary,
    title: patch.title ?? current.title,
    venueId,
    weeks: patch.weeks ?? current.weeks,
  };
}

/**
 * Every reason `patch` can't be saved onto `course`: the course rules on
 * the result, a slug the patch names that another course holds (when the
 * result is published), and, when the patch changes the status or the
 * dates, a result that is over but isn't `closed`. Editing only the texts
 * of a course that is over is fine. A slug the patch doesn't name is made
 * on saving, always valid and free.
 */
export async function coursePatchProblems(
  ctx: Pick<QueryCtx, "db">,
  opts: { course: Doc<"courses">; patch: CoursePatch },
) {
  const next = await patchedFields(ctx, opts);
  const timing = TIMING_KEYS.some((key) => opts.patch[key] !== undefined);
  const named = opts.patch.slug !== undefined;
  return [
    ...(timing ? pastCourseProblems({ course: next, today: today() }) : []),
    ...(named
      ? await saveProblems(ctx, { except: opts.course._id, fields: next })
      : [...courseProblems(next), ...venueMissing(next)]),
  ];
}

/**
 * Saves `patch` onto `course` once {@link coursePatchProblems} finds
 * nothing: what `courses.update` and the MCP server's `update_course` do.
 * Throws a {@link CourseRejection} otherwise.
 */
export async function patchCourse(
  ctx: MutationCtx,
  opts: { course: Doc<"courses">; patch: CoursePatch },
) {
  const problems = await coursePatchProblems(ctx, opts);
  if (problems.length > 0) {
    rejectCourse(problems);
  }
  const next = await patchedFields(ctx, opts);
  if (next.venueId === null) {
    return rejectCourse(["VENUE_MISSING"]);
  }
  const slug = await slugForSave(ctx, {
    before: opts.course,
    named: opts.patch.slug ?? null,
    next,
  });
  await ctx.db.patch("courses", opts.course._id, {
    ...opts.patch,
    slug,
    updatedAt: Date.now(),
    // A row saved before venues were shared drops its own copy of the venue.
    venue: undefined,
    venueId: next.venueId,
  });
  await recordSlugChange(ctx, { after: { slug, status: next.status }, before: opts.course });
}

/** Removes a course from every list; the row stays (bookings point at it). */
export async function removeCourse(ctx: MutationCtx, id: Id<"courses">) {
  const now = Date.now();
  await ctx.db.patch("courses", id, { deletedAt: now, updatedAt: now });
}

/**
 * Admins: change some of a course's fields; an omitted key stays as it is.
 * The slug follows the Swedish title and start year (`slugForSave`) unless
 * the patch names one; a published course's old slug keeps leading to it.
 * `venueId` moves it to another venue (`null`: the default).
 */
export const update = mutation({
  args: {
    id: v.id("courses"),
    patch: v.object({
      kind: v.optional(courseKindValidator),
      prices: v.optional(v.array(coursePriceValidator)),
      sessions: v.optional(v.array(courseSessionValidator)),
      slug: v.optional(v.string()),
      spotsPerSession: v.optional(spotsPerSessionValidator),
      startDate: v.optional(v.string()),
      status: v.optional(courseStatusValidator),
      summary: v.optional(localizedValidator),
      title: v.optional(localizedValidator),
      // `null`: the default venue.
      venueId: v.optional(courseVenueChoiceValidator),
      weeks: v.optional(v.number()),
    }),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const course = await requireLiveCourse(ctx, args.id);
    await patchCourse(ctx, { course, patch: args.patch });
    return null;
  },
  returns: v.null(),
});

/** Admins: remove a course from every list. The row stays (soft delete). */
export const remove = mutation({
  args: { id: v.id("courses") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireLiveCourse(ctx, args.id);
    await removeCourse(ctx, args.id);
    return null;
  },
  returns: v.null(),
});
