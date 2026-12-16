/**
 * What the web app's launch gate asks (`web/src/lib/launch-gate.ts`): while
 * marvetta.com is gated, a live studio's public pages and booking links stay
 * open to everyone. Public, like the pages themselves; each answers only a
 * yes or no.
 */
import { v } from "convex/values";
import { query } from "./_generated/server";
import { resolveStudioSlug } from "./studioHandles";

/**
 * Whether `slug` (a handle, an old handle or a placeholder id) belongs to a
 * live studio. An old address counts too, so its redirect goes through.
 */
export const bySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const resolved = await resolveStudioSlug(ctx.db, args.slug);
    if (resolved === null) {
      return false;
    }
    if (resolved.kind === "studio") {
      return resolved.studio.live;
    }
    const target = await resolveStudioSlug(ctx.db, resolved.slug);
    return target?.kind === "studio" && target.studio.live;
  },
  returns: v.boolean(),
});

/** Whether the booking link's `token` is for an order at a live studio. */
export const byBookingToken = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) {
      return false;
    }
    const order = await ctx.db
      .query("orders")
      .withIndex("by_accessToken", (q) => q.eq("accessToken", args.token))
      .unique();
    const studio = order && (await ctx.db.get("studios", order.studioId));
    return studio?.live ?? false;
  },
  returns: v.boolean(),
});
