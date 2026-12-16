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
import { sessionsWithSpotsLeft, spotsPerSession, spotsTakenBySession } from "./courseSpots";
import {
  courseFieldsValidator,
  courseKindValidator,
  coursePatchValidator,
  coursePriceValidator,
  courseSessionValidator,
  courseStatusValidator,
  courseVenueValidator,
  localizedValidator,
  publicCourseValidator,
  spotsPerSessionValidator,
} from "./courseValidators";
import schema from "./schema";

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
    venue: course.venue,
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
 * One bookable, full or finished course by its slug (the booking page and
 * the course's calendar file, `/calendar/<slug>.ics`), as `PublicCourse`.
 * `null` for drafts, deleted courses and unknown slugs. No sign-in needed.
 */
export const getPublicBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const matches = await ctx.db
      .query("courses")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .take(MAX_LISTED_COURSES);
    const live = matches.find((course) => course.deletedAt === null);
    return live ? await toPublicCourse(ctx, live) : null;
  },
  returns: v.union(publicCourseValidator, v.null()),
});

/** A live (not deleted) course by an id from a client, or `null`. */
export async function getLiveCourse(ctx: Pick<QueryCtx, "db">, id: string) {
  const courseId = ctx.db.normalizeId("courses", id);
  const course = courseId ? await ctx.db.get("courses", courseId) : null;
  return course && course.deletedAt === null ? course : null;
}

/** A course as admins see it: the row, always with `spotsPerSession` (`null` is no limit). */
const adminCourseValidator = schema
  .doc("courses")
  .omit("spotsPerSession")
  .extend({ spotsPerSession: spotsPerSessionValidator });

function toAdminCourse(course: Doc<"courses">): Infer<typeof adminCourseValidator> {
  return { ...course, spotsPerSession: spotsPerSession(course) };
}

/** Admins: every live course, drafts included. `null` for anyone else. */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const courses = await listLiveCourses(ctx);
    return courses.map((course) => toAdminCourse(course));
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
    return course ? toAdminCourse(course) : null;
  },
  returns: v.union(adminCourseValidator, v.null()),
});

/** Whether a live course other than `except` already uses `slug`. */
async function slugTaken(
  ctx: Pick<QueryCtx, "db">,
  opts: { except: Id<"courses"> | null; slug: string },
) {
  const matches = await ctx.db
    .query("courses")
    .withIndex("by_slug", (q) => q.eq("slug", opts.slug))
    .take(MAX_LISTED_COURSES);
  return matches.some((course) => course.deletedAt === null && course._id !== opts.except);
}

/**
 * Every reason `fields` can't be saved: the rules in `courseRules.ts` and
 * a slug no other live course (but `except`) uses. Empty when it can.
 */
async function saveProblems(
  ctx: Pick<QueryCtx, "db">,
  opts: { except: Id<"courses"> | null; fields: CourseFields },
) {
  const problems = [...courseProblems(opts.fields)];
  if (await slugTaken(ctx, { except: opts.except, slug: opts.fields.slug })) {
    problems.push("SLUG_TAKEN");
  }
  return problems;
}

function rejectCourse(problems: Array<CourseProblem>) {
  const rejection: CourseRejection = { code: "COURSE_REJECTED", problems };
  throw new ConvexError(rejection);
}

/** Throws a {@link CourseRejection} unless `fields` can be saved. */
async function assertSavable(
  ctx: Pick<MutationCtx, "db">,
  opts: { except: Id<"courses"> | null; fields: CourseFields },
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

/** What `courses.create` takes: every field, and `slug: null` to have one made. */
export const newCourseValidator = courseFieldsValidator
  .omit("slug")
  .extend({ slug: v.union(v.string(), v.null()) });

export type NewCourse = Infer<typeof newCourseValidator>;

/**
 * Every reason `course` can't be created: the course rules, a course that
 * is already over but isn't `closed` (`pastCourseProblems`), and for a
 * given slug that it is free. A slug that is made (`slug: null`) is always
 * valid and free. Empty when it can be created.
 */
export async function newCourseProblems(ctx: Pick<QueryCtx, "db">, course: NewCourse) {
  const past = pastCourseProblems({ course, today: today() });
  if (course.slug === null) {
    return [...past, ...courseProblems({ ...course, slug: courseSlug(course) })];
  }
  return [
    ...past,
    ...(await saveProblems(ctx, { except: null, fields: { ...course, slug: course.slug } })),
  ];
}

/** The most numbered addresses tried for one title before giving up (`…-2` to `…-50`). */
const MAX_SLUG_SUFFIX = 50;

/**
 * `base` if no live course uses it, else the first of `base-2`, `base-3`, …
 * that is free.
 */
async function freeSlug(ctx: Pick<QueryCtx, "db">, base: string) {
  if (!(await slugTaken(ctx, { except: null, slug: base }))) {
    return base;
  }
  for (let suffix = 2; suffix <= MAX_SLUG_SUFFIX; suffix++) {
    const candidate = `${base}-${suffix}`;
    if (!(await slugTaken(ctx, { except: null, slug: candidate }))) {
      return candidate;
    }
  }
  throw new Error(`Could not find a free address for a course named like ${base}`);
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
  const slug = course.slug ?? (await freeSlug(ctx, courseSlug(course)));
  return await insertCourse(ctx, { ...course, slug });
}

/**
 * Admins: add a course. `slug: null` makes its address from the Swedish
 * title and the year it starts (`courseSlug`), numbered if a live course
 * already has that one; a string is used as it is, if it is valid and free.
 * A course that is already over must be `closed` (`PAST_COURSE_NOT_CLOSED`).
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

/** The course `patch` makes of `course`. */
function patchedFields(opts: { course: Doc<"courses">; patch: CoursePatch }): CourseFields {
  const current = opts.course;
  const patch = opts.patch;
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
    venue: patch.venue ?? current.venue,
    weeks: patch.weeks ?? current.weeks,
  };
}

/**
 * Every reason `patch` can't be saved onto `course`: the course rules and
 * slug on the result, and, when the patch changes the status or the
 * dates, a result that is over but isn't `closed`. Editing only the texts
 * of a course that is over is fine.
 */
export async function coursePatchProblems(
  ctx: Pick<QueryCtx, "db">,
  opts: { course: Doc<"courses">; patch: CoursePatch },
) {
  const next = patchedFields(opts);
  const timing = TIMING_KEYS.some((key) => opts.patch[key] !== undefined);
  return [
    ...(timing ? pastCourseProblems({ course: next, today: today() }) : []),
    ...(await saveProblems(ctx, { except: opts.course._id, fields: next })),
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
  await ctx.db.patch("courses", opts.course._id, { ...opts.patch, updatedAt: Date.now() });
}

/** Removes a course from every list; the row stays (bookings point at it). */
export async function removeCourse(ctx: MutationCtx, id: Id<"courses">) {
  const now = Date.now();
  await ctx.db.patch("courses", id, { deletedAt: now, updatedAt: now });
}

/** Admins: change some of a course's fields; an omitted key stays as it is. */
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
      venue: v.optional(courseVenueValidator),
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
