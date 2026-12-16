import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { appIdentity } from "./authIdentity";
import type { AppIdentity } from "./authIdentity";
import { getProfileByTokenIdentifier } from "./profile";

type AuthDbCtx = Pick<QueryCtx, "auth" | "db">;

/** The signed-in caller's profile when it is an admin's, else `null`. */
export async function adminProfile(ctx: AuthDbCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }
  const profile = await getProfileByTokenIdentifier(ctx, appIdentity(identity).tokenIdentifier);
  return profile?.isAdmin === true ? profile : null;
}

/**
 * Whether the caller is signed in and their `userProfiles.isAdmin` is set.
 * Admin read queries answer `null` instead of failing when this is false, so
 * the `/admin` pages' loaders never throw for a visitor the layout turns away.
 */
export async function isAdminCaller(ctx: AuthDbCtx) {
  return (await adminProfile(ctx)) !== null;
}

type AdminCaller = { caller: AppIdentity; profile: Doc<"userProfiles"> };

async function requireAdminCaller(ctx: AuthDbCtx): Promise<AdminCaller> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Not authenticated");
  }
  const caller = appIdentity(identity);
  const profile = await getProfileByTokenIdentifier(ctx, caller.tokenIdentifier);
  if (profile?.isAdmin !== true) {
    throw new Error("Not authorized");
  }
  return { caller, profile };
}

/**
 * Authenticated caller with `userProfiles.isAdmin` (set by hand in the Convex
 * dashboard, see the README). Gates every admin mutation.
 */
export async function requireAdmin(ctx: AuthDbCtx) {
  return (await requireAdminCaller(ctx)).caller;
}

/** {@link requireAdmin}, answering the admin's profile (what their API keys belong to). */
export async function requireAdminProfile(ctx: AuthDbCtx) {
  return (await requireAdminCaller(ctx)).profile;
}
