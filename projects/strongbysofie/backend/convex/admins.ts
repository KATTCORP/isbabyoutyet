import { v } from "convex/values";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { adminProfile, requireAdminProfile } from "./adminAccess";
import { authComponent } from "./auth";

/** More admins than there will ever be; the list of them stops here. */
const MAX_ADMINS = 20;

/**
 * Where a new booking's notification goes: the email address of every admin
 * account that hasn't turned the notifications off
 * (`bookingNotificationOptOuts`, at `/admin/settings`). The demo admin is left out, since
 * `test@example.com` receives nothing, so a preview with no other admin
 * sends no notification. May be empty: then none is sent.
 */
export async function adminNotificationEmails(ctx: QueryCtx) {
  const admins = await ctx.db
    .query("userProfiles")
    .withIndex("by_isAdmin", (q) => q.eq("isAdmin", true))
    .take(MAX_ADMINS);
  const optedOut = await Promise.all(admins.map((admin) => optOutOf(ctx, admin._id)));
  const users = await Promise.all(
    admins
      .filter((_admin, index) => optedOut[index] === null)
      .map((admin) => authComponent.getAnyUserById(ctx, admin.userId)),
  );
  return users.flatMap((user) => (user && user.email !== DEMO_ADMIN.email ? [user.email] : []));
}

/** The admin `profileId`'s opt-out of the booking notifications, or `null` while they get them. */
async function optOutOf(ctx: Pick<QueryCtx, "db">, profileId: Id<"userProfiles">) {
  return await ctx.db
    .query("bookingNotificationOptOuts")
    .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
    .unique();
}

/**
 * Admins: whether they get the email about each new booking
 * (`{ bookingNotifications }`, on unless they turned it off); `null` for
 * anyone else.
 */
export const getNotifications = query({
  args: {},
  handler: async (ctx) => {
    const profile = await adminProfile(ctx);
    if (!profile) {
      return null;
    }
    return { bookingNotifications: (await optOutOf(ctx, profile._id)) === null };
  },
  returns: v.union(v.object({ bookingNotifications: v.boolean() }), v.null()),
});

/** Admins: turns the email about each new booking on or off, for themselves only. */
export const setNotifications = mutation({
  args: { bookingNotifications: v.boolean() },
  handler: async (ctx, args) => {
    const profile = await requireAdminProfile(ctx);
    const optOut = await optOutOf(ctx, profile._id);
    if (args.bookingNotifications && optOut) {
      await ctx.db.delete("bookingNotificationOptOuts", optOut._id);
    }
    if (!args.bookingNotifications && !optOut) {
      await ctx.db.insert("bookingNotificationOptOuts", { profileId: profile._id });
    }
    return null;
  },
  returns: v.null(),
});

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
    // Errors never carry the address: Convex reports them to Sentry as they are.
    if (!user) {
      console.warn("admins.set_admin_refused", { reason: "no_account" });
      throw new Error("No account with that email");
    }
    const updated = await setAdminForUser(ctx, { isAdmin: args.isAdmin, userId: user._id });
    if (!updated) {
      console.warn("admins.set_admin_refused", { reason: "no_profile", userId: user._id });
      throw new Error("That account has no profile yet; sign in once first");
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Sets `isAdmin` on the profile of the Better Auth user `userId`. Answers
 * `false`, changing nothing, when that user has no profile yet.
 */
export async function setAdminForUser(
  ctx: MutationCtx,
  opts: { isAdmin: boolean; userId: string },
) {
  const profile = await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", (q) => q.eq("userId", opts.userId))
    .unique();
  if (!profile) {
    return false;
  }
  if (profile.isAdmin !== opts.isAdmin) {
    await ctx.db.patch("userProfiles", profile._id, { isAdmin: opts.isAdmin });
  }
  return true;
}
