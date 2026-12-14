import { v } from "convex/values";
import { PLACEHOLDER_COURSES } from "../src/courses";
import { internalMutation } from "./_generated/server";
import { insertCourse } from "./courses";

/**
 * Fills an empty `courses` table with `PLACEHOLDER_COURSES`, so a fresh local
 * or preview backend has something to show. Does nothing once any course
 * exists (deleted ones included), so it is safe to run on every deploy.
 * Run by `pnpm setup-dev` and by `configureVercel.ts` on previews, never on
 * production.
 */
export const seedPlaceholderCourses = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("courses").first();
    if (existing) {
      return { inserted: 0 };
    }
    for (const course of PLACEHOLDER_COURSES) {
      await insertCourse(ctx, {
        kind: course.kind,
        prices: [...course.prices],
        sessions: [...course.sessions],
        slug: course.slug,
        startDate: course.startDate,
        status: course.status,
        summary: course.summary,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      });
    }
    return { inserted: PLACEHOLDER_COURSES.length };
  },
  returns: v.object({ inserted: v.number() }),
});
