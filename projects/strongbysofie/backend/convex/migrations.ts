/**
 * One-off data migrations. `configure:vercel` (`scripts/configureVercel.ts`)
 * runs each on every deploy, production included, right after the
 * functions are pushed; each is idempotent, so a second run changes
 * nothing. Locally `pnpm seed` runs them before the seeds.
 */
import { v } from "convex/values";
import { MALMO_MUAY_THAI } from "../src/courses";
import type { Doc } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { defaultVenue, ensureVenue } from "./venues";

/**
 * Points one course saved before venues were shared at a `venues` row: the
 * one with the same name, address and city as its own copy (added when
 * there is none), and drops the copy. A course with a `venueId` already is
 * left alone. Answers whether it changed the row.
 */
export async function linkCourseVenue(ctx: MutationCtx, course: Doc<"courses">) {
  if (course.venueId !== undefined) {
    return false;
  }
  const venueId = await ensureVenue(ctx, course.venue ?? MALMO_MUAY_THAI);
  await ctx.db.patch("courses", course._id, { venue: undefined, venueId });
  return true;
}

/**
 * Shared venues: makes sure there is a venue (Malmö Muay Thai, Barkgatan 9,
 * the default, on a deployment that had none), then points every course
 * that still has its own copy of a venue at the matching row. Production
 * had only drafts at Malmö Muay Thai when this shipped, so they all end up
 * at that one row. Deployments are small (at most a few hundred courses),
 * so one transaction does it.
 */
export const linkCourseVenues = internalMutation({
  args: {},
  handler: async (ctx) => {
    const hadVenue = (await defaultVenue(ctx)) !== null;
    if (!hadVenue) {
      await ensureVenue(ctx, MALMO_MUAY_THAI);
    }
    let linked = 0;
    const courses = await ctx.db.query("courses").collect();
    for (const course of courses) {
      if (await linkCourseVenue(ctx, course)) {
        linked += 1;
      }
    }
    return { createdDefault: !hadVenue, linked };
  },
  returns: v.object({ createdDefault: v.boolean(), linked: v.number() }),
});
