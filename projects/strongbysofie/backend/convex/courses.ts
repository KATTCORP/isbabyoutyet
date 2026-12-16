import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import type { PublicCourseStatus } from "../src/courses";
import { courseProblems, courseSlug } from "../src/courseRules";
import type { CourseFields, CourseProblem, CourseStatus } from "../src/courseRules";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { sessionsWithSpotsLeft, spotsPerSession, spotsTakenBySession } from "./courseSpots";
import {
  courseFieldsValidator,
  courseKindValidator,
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

/** Throws a {@link CourseRejection} unless `fields` can be saved. */
async function assertSavable(
  ctx: Pick<MutationCtx, "db">,
  opts: { except: Id<"courses"> | null; fields: CourseFields },
) {
  const problems = [...courseProblems(opts.fields)];
  if (await slugTaken(ctx, { except: opts.except, slug: opts.fields.slug })) {
    problems.push("SLUG_TAKEN");
  }
  if (problems.length > 0) {
    const rejection: CourseRejection = { code: "COURSE_REJECTED", problems };
    throw new ConvexError(rejection);
  }
}

/** Inserts a course after the same checks `create` makes, without the admin check (seed). */
export async function insertCourse(ctx: MutationCtx, fields: Infer<typeof courseFieldsValidator>) {
  await assertSavable(ctx, { except: null, fields });
  return await ctx.db.insert("courses", { ...fields, deletedAt: null, updatedAt: Date.now() });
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
 * Admins: add a course. `slug: null` makes its address from the Swedish
 * title and the year it starts (`courseSlug`), numbered if a live course
 * already has that one; a string is used as it is, if it is valid and free.
 */
export const create = mutation({
  args: {
    course: courseFieldsValidator.omit("slug").extend({ slug: v.union(v.string(), v.null()) }),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const slug = args.course.slug ?? (await freeSlug(ctx, courseSlug(args.course)));
    return await insertCourse(ctx, { ...args.course, slug });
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
    const current = await requireLiveCourse(ctx, args.id);
    const next: CourseFields = {
      kind: args.patch.kind ?? current.kind,
      prices: args.patch.prices ?? current.prices,
      sessions: args.patch.sessions ?? current.sessions,
      slug: args.patch.slug ?? current.slug,
      // `null` in the patch removes the limit; only a missing key keeps it.
      spotsPerSession:
        args.patch.spotsPerSession === undefined
          ? spotsPerSession(current)
          : args.patch.spotsPerSession,
      startDate: args.patch.startDate ?? current.startDate,
      status: args.patch.status ?? current.status,
      summary: args.patch.summary ?? current.summary,
      title: args.patch.title ?? current.title,
      venue: args.patch.venue ?? current.venue,
      weeks: args.patch.weeks ?? current.weeks,
    };
    await assertSavable(ctx, { except: args.id, fields: next });
    await ctx.db.patch("courses", args.id, { ...args.patch, updatedAt: Date.now() });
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
    const now = Date.now();
    await ctx.db.patch("courses", args.id, { deletedAt: now, updatedAt: now });
    return null;
  },
  returns: v.null(),
});
