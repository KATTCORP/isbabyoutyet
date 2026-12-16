import { v } from "convex/values";
import { query } from "./_generated/server";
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

/** The signed-in coach's account and preferences, or `null` when signed out. */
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
      locale: profile?.locale ?? DEFAULT_LOCALE,
      name: user?.name ?? "",
      timeZone: resolveTimeZone(profile?.timeZone),
    };
  },
  returns: v.union(
    v.object({
      email: v.string(),
      emailVerified: v.boolean(),
      locale: supportedLocaleValidator,
      name: v.string(),
      timeZone: v.string(),
    }),
    v.null(),
  ),
});
