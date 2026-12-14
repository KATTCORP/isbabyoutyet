import { v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";

/**
 * Makes the account with `email` an admin, or takes that away. Internal, so
 * only the dashboard or the CLI can run it (see the README):
 *
 *   pnpm exec convex run admins:setAdmin '{"email":"sofie@example.com","isAdmin":true}'
 *
 * The account must have signed in once, which creates its profile.
 */
export const setAdmin = internalMutation({
  args: { email: v.string(), isAdmin: v.boolean() },
  handler: async (ctx, args) => {
    const user = await ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "user",
      where: [{ field: "email", value: args.email.trim().toLowerCase() }],
    });
    if (!user) {
      throw new Error(`No account with the email ${args.email}`);
    }
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .unique();
    if (!profile) {
      throw new Error(`${args.email} has no profile yet; sign in once first`);
    }
    await ctx.db.patch("userProfiles", profile._id, { isAdmin: args.isAdmin });
    return null;
  },
  returns: v.null(),
});
