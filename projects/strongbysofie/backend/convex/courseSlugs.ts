/**
 * A course's address (slug) and the old ones that still lead to it, like
 * Is Baby Out Yet?'s `babyPublicId.ts`:
 *
 * - A draft's slug is provisional: made from its Swedish title and start
 *   year (`courseSlug`) on every save, or the one the save names, and it
 *   holds nothing, so two drafts may share one.
 * - Publishing (leaving `draft`) reserves it: the made slug, or `-2`, `-3`,
 *   … when a published course has it or it is another course's old one.
 * - A published course whose title or start year gives a new slug moves to
 *   it, and the old one goes into `courseSlugHistory`. Old slugs stay their
 *   course's own while it is live; taking one back removes it from history.
 * - A deleted course releases its slug and its old ones.
 *
 * Public lookups take a course id (the permanent link), the current slug
 * or an old one (`findPublicCourseByRef`).
 */
import { courseSlug } from "../src/courseRules";
import type { CourseFields, CourseSlugSource } from "../src/courseRules";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type Db = Pick<QueryCtx, "db">;

/** More rows than one slug will ever match; reads stop here instead of being unbounded. */
const MAX_MATCHES = 200;

/** The most numbered addresses tried for one title before giving up (`…-2` to `…-50`). */
const MAX_SLUG_SUFFIX = 50;

/** Live and not a draft: on the public site, and holding its slug. */
function isPublished(course: Doc<"courses"> | null): course is Doc<"courses"> {
  return course !== null && course.deletedAt === null && course.status !== "draft";
}

/** Published courses whose current slug is `slug`. */
async function publishedBySlug(ctx: Db, slug: string) {
  const matches = await ctx.db
    .query("courses")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .take(MAX_MATCHES);
  return matches.filter((course) => isPublished(course));
}

/** Live courses (drafts included) that had `slug` before, most recent first. */
async function liveByOldSlug(ctx: Db, slug: string) {
  const rows = await ctx.db
    .query("courseSlugHistory")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .order("desc")
    .take(MAX_MATCHES);
  const courses = await Promise.all(rows.map((row) => ctx.db.get("courses", row.courseId)));
  return courses.filter(
    (course): course is Doc<"courses"> => course !== null && course.deletedAt === null,
  );
}

/**
 * The published course `ref` names: a course id, its current slug or one
 * it had before, tried in that order. `null` for drafts, deleted courses
 * and anything unknown. Its `slug` is the current one, so a caller that
 * was given something else can redirect.
 */
export async function findPublicCourseByRef(ctx: Db, ref: string) {
  const id = ctx.db.normalizeId("courses", ref);
  const [byId, byCurrent, byOld] = await Promise.all([
    id === null ? null : ctx.db.get("courses", id),
    publishedBySlug(ctx, ref),
    liveByOldSlug(ctx, ref),
  ]);
  return [byId, ...byCurrent, ...byOld].find((course) => isPublished(course)) ?? null;
}

/** A slug, and the course that wants it (`null` for a new one). */
export type SlugClaim = {
  readonly courseId: Id<"courses"> | null;
  readonly slug: string;
};

/**
 * Whether `slug` belongs to another course: the current slug of a published
 * one, or an old slug of a live one. Drafts hold nothing.
 */
export async function slugTaken(ctx: Db, claim: SlugClaim) {
  const [current, old] = await Promise.all([
    publishedBySlug(ctx, claim.slug),
    liveByOldSlug(ctx, claim.slug),
  ]);
  return [...current, ...old].some((course) => course._id !== claim.courseId);
}

/** `base` if it is free for the course, else the first free of `base-2`, `base-3`, … */
async function reserveSlug(ctx: Db, claim: SlugClaim) {
  for (let suffix = 1; suffix <= MAX_SLUG_SUFFIX; suffix++) {
    const slug = suffix === 1 ? claim.slug : `${claim.slug}-${suffix}`;
    if (!(await slugTaken(ctx, { courseId: claim.courseId, slug }))) {
      return slug;
    }
  }
  throw new Error(`Could not find a free address for a course named like ${claim.slug}`);
}

/** A save of a course: what it was (`null` when new), what it becomes, and a slug it names. */
export type SlugSave = {
  readonly before: Doc<"courses"> | null;
  /** A slug the save names (`courses.create` with a string, a patch's `slug`), or `null`. */
  readonly named: string | null;
  readonly next: CourseSlugSource & Pick<CourseFields, "status">;
};

/**
 * The slug a course gets from a save. A draft: the one named, or the one its
 * title and start year make. Published: the one named (its caller checked
 * it is free), the one it has while its title and start year make the same
 * one as before, or else the made one reserved (numbered if taken).
 */
export async function slugForSave(ctx: Db, save: SlugSave) {
  const made = courseSlug(save.next);
  if (save.named !== null) {
    return save.named;
  }
  if (save.next.status === "draft") {
    return made;
  }
  const before = save.before;
  if (before !== null && before.status !== "draft" && courseSlug(before) === made) {
    return before.slug;
  }
  return await reserveSlug(ctx, { courseId: before?._id ?? null, slug: made });
}

/** `slug`'s rows in the course's own history. */
async function ownHistory(ctx: Db, claim: SlugClaim) {
  const rows = await ctx.db
    .query("courseSlugHistory")
    .withIndex("by_slug", (q) => q.eq("slug", claim.slug))
    .take(MAX_MATCHES);
  return rows.filter((row) => row.courseId === claim.courseId);
}

/** A saved course: what it was, and its slug and status now. */
export type SavedSlug = {
  readonly after: Pick<Doc<"courses">, "slug" | "status">;
  readonly before: Doc<"courses">;
};

/**
 * Keeps the history after a save. A slug the course had while published
 * goes into it when the course leaves it, or goes back to draft (so the
 * slug stays its own, and old links find it again once it is published).
 * A published course that takes back one of its old slugs removes it.
 */
export async function recordSlugChange(ctx: Pick<MutationCtx, "db">, saved: SavedSlug) {
  const { after, before } = saved;
  const leaves = before.slug !== after.slug || after.status === "draft";
  if (before.status !== "draft" && leaves) {
    const kept = await ownHistory(ctx, { courseId: before._id, slug: before.slug });
    if (kept.length === 0) {
      await ctx.db.insert("courseSlugHistory", {
        courseId: before._id,
        createdAt: Date.now(),
        slug: before.slug,
      });
    }
  }
  if (after.status !== "draft") {
    const reclaimed = await ownHistory(ctx, { courseId: before._id, slug: after.slug });
    for (const row of reclaimed) {
      await ctx.db.delete("courseSlugHistory", row._id);
    }
  }
}
