import type { PaginationResult } from "convex/server";
import type { QueryCtx } from "./_generated/server";
import type { AppIdentity } from "./authIdentity";
import { appIdentity } from "./authIdentity";

type AuthDbCtx = Pick<QueryCtx, "auth" | "db">;

export async function getUserAdminFlag(ctx: Pick<QueryCtx, "db">, identity: AppIdentity) {
  const profile = await ctx.db
    .query("userProfiles")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  return profile?.isAdmin === true;
}

async function requireAdminIdentity(ctx: AuthDbCtx, identity: AppIdentity) {
  if (!(await getUserAdminFlag(ctx, identity))) {
    throw new Error("Not authorized");
  }
  return identity;
}

/**
 * Authenticated caller with `userProfiles.isAdmin`. Used for staff-only
 * dashboards (global baby list, recent users) — not baby-page roles.
 */
export async function requireAdmin(ctx: AuthDbCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Not authenticated");
  }
  return await requireAdminIdentity(ctx, appIdentity(identity));
}

/**
 * {@link requireAdmin} for the admin dashboard's list queries, but `null`
 * when signed out. An expired session reruns every live query on the page
 * before `/_auth` redirects to login, and an error there would reach Sentry
 * for each one. Signed-in non-admins still fail.
 */
export async function requireAdminUnlessSignedOut(ctx: AuthDbCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }
  return await requireAdminIdentity(ctx, appIdentity(identity));
}

/** What an admin list query answers a signed-out caller. */
export function signedOutPage(): PaginationResult<never> {
  return { continueCursor: "", isDone: true, page: [] };
}
