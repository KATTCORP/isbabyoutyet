import { v } from "convex/values";
import { PLACEHOLDER_COURSES } from "../src/courses";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { components } from "./_generated/api";
import type { MutationCtx } from "./_generated/server";
import { internalMutation } from "./_generated/server";
import { setAdminForUser } from "./admins";
import { createAuth } from "./auth";
import { insertCourse } from "./courses";
import { ensureUserProfileForAuthUser } from "./profileBootstrap";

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

/**
 * Makes sure the demo admin (`DEMO_ADMIN`, test@example.com / password)
 * exists and is an admin: signs it up through Better Auth if the email is
 * free, makes its profile if it has none, and sets `isAdmin`. A password
 * changed since is left alone. Safe to run on every deploy. Run by
 * `pnpm setup-dev` (or `pnpm seed`) and by `configureVercel.ts` on previews,
 * never on production.
 */
export const seedDemoAdmin = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "user",
      where: [{ field: "email", value: DEMO_ADMIN.email }],
    });
    const created = !existing;
    const userId = created ? await signUpDemoAdmin(ctx) : String(existing._id);
    await ensureUserProfileForAuthUser(ctx, { localeHint: null, timeZoneHint: null, userId });
    await setAdminForUser(ctx, { isAdmin: true, userId });
    return { created, email: DEMO_ADMIN.email };
  },
  returns: v.object({ created: v.boolean(), email: v.string() }),
});

async function signUpDemoAdmin(ctx: MutationCtx) {
  const signedUp = await createAuth(ctx).api.signUpEmail({
    body: { email: DEMO_ADMIN.email, name: DEMO_ADMIN.name, password: DEMO_ADMIN.password },
  });
  return signedUp.user.id;
}
