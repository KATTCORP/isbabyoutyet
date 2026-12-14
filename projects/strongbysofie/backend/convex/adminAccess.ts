import type { QueryCtx } from "./_generated/server";
import { appIdentity } from "./authIdentity";
import { getProfileByTokenIdentifier } from "./profile";

type AuthDbCtx = Pick<QueryCtx, "auth" | "db">;

/**
 * Whether the caller is signed in and their `userProfiles.isAdmin` is set.
 * Admin read queries answer `null` instead of failing when this is false, so
 * the `/admin` pages' loaders never throw for a visitor the layout turns away.
 */
export async function isAdminCaller(ctx: AuthDbCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return false;
  }
  const profile = await getProfileByTokenIdentifier(ctx, appIdentity(identity).tokenIdentifier);
  return profile?.isAdmin === true;
}

/**
 * Authenticated caller with `userProfiles.isAdmin` (set by hand in the Convex
 * dashboard, see the README). Gates every admin mutation.
 */
export async function requireAdmin(ctx: AuthDbCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Not authenticated");
  }
  const caller = appIdentity(identity);
  const profile = await getProfileByTokenIdentifier(ctx, caller.tokenIdentifier);
  if (profile?.isAdmin !== true) {
    throw new Error("Not authorized");
  }
  return caller;
}
