import { v } from "convex/values";
import { internalQuery, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { DEFAULT_LOCALE } from "../src/i18n";
import { resolveTimeZone } from "../src/timeZone";
import { authComponent } from "./auth";
import { appIdentity } from "./authIdentity";
import { supportedLocaleValidator } from "./i18n";

export async function getProfileByTokenIdentifier(
  ctx: Pick<QueryCtx, "db">,
  tokenIdentifier: string,
) {
  return await ctx.db
    .query("userProfiles")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", tokenIdentifier))
    .unique();
}

/**
 * The signed-in user's account and preferences, or `null` when signed out.
 * `isAdmin` decides whether the `/admin` pages open.
 */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }
    const caller = appIdentity(identity);
    const [profile, user] = await Promise.all([
      getProfileByTokenIdentifier(ctx, caller.tokenIdentifier),
      authComponent.getAnyUserById(ctx, caller.authUserId),
    ]);
    return {
      email: user?.email ?? "",
      emailVerified: user?.emailVerified ?? false,
      isAdmin: profile?.isAdmin ?? false,
      locale: profile?.locale ?? DEFAULT_LOCALE,
      name: user?.name ?? "",
      timeZone: resolveTimeZone(profile?.timeZone),
    };
  },
  returns: v.union(
    v.object({
      email: v.string(),
      emailVerified: v.boolean(),
      isAdmin: v.boolean(),
      locale: supportedLocaleValidator,
      name: v.string(),
      timeZone: v.string(),
    }),
    v.null(),
  ),
});

/** The language a user's email is written in (the password-reset email). */
export const localeForAuthUser = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();
    return profile?.locale ?? DEFAULT_LOCALE;
  },
  returns: supportedLocaleValidator,
});
