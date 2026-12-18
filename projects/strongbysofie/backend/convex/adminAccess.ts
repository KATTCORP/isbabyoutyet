import type { UserIdentity } from "convex/server";
import { isJsonObjectValue, parseJsonNumber, parseOptionalString } from "@workspace/runtime/json";
import { components } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { appIdentity } from "./authIdentity";
import type { AppIdentity } from "./authIdentity";
import { getProfileByTokenIdentifier } from "./profile";

type AuthDbCtx = Pick<QueryCtx, "auth" | "db" | "runQuery">;

/**
 * Whether the Better Auth session the caller's Convex JWT was signed for
 * (its `sessionId` claim) still exists, hasn't expired and is the JWT
 * subject's (as the library's `safeGetAuthUser` checks). A JWT stays valid for about 15
 * minutes after it is signed, while a password reset (or a password change,
 * see `auth.ts`) deletes the account's sessions at once: without this, a
 * JWT signed for the old session could still make a never-expiring API key
 * (`mcpTokens.create`) after the owner had taken the account back.
 */
async function sessionIsLive(ctx: AuthDbCtx, identity: UserIdentity) {
  const sessionId = parseOptionalString(identity["sessionId"]);
  if (sessionId === null) {
    return false;
  }
  const session: unknown = await ctx.runQuery(components.betterAuth.adapter.findOne, {
    model: "session",
    where: [{ field: "_id", value: sessionId }],
  });
  if (!isJsonObjectValue(session)) {
    return false;
  }
  const expiresAt = parseJsonNumber(session["expiresAt"] ?? null);
  return (
    expiresAt !== null &&
    expiresAt > Date.now() &&
    parseOptionalString(session["userId"]) === identity.subject
  );
}

/**
 * Whether the signed-in caller's profile is an admin's, from the database
 * alone: what the state machines' `admin` role checks (a role's check can't
 * call a component). Every mutation that sends an admin's event checks
 * `requireAdmin` first, live session included.
 */
export async function hasAdminProfile(ctx: Pick<QueryCtx, "auth" | "db">) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return false;
  }
  const profile = await getProfileByTokenIdentifier(ctx, appIdentity(identity).tokenIdentifier);
  return profile?.isAdmin === true;
}

/**
 * The signed-in caller's profile when it is an admin's and their session
 * is still live ({@link sessionIsLive}), else `null`.
 */
export async function adminProfile(ctx: AuthDbCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }
  const profile = await getProfileByTokenIdentifier(ctx, appIdentity(identity).tokenIdentifier);
  if (profile?.isAdmin !== true || !(await sessionIsLive(ctx, identity))) {
    return null;
  }
  return profile;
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
  if (!(await sessionIsLive(ctx, identity))) {
    throw new Error("Not authenticated");
  }
  return { caller, profile };
}

/**
 * Authenticated caller with `userProfiles.isAdmin` (set by hand in the Convex
 * dashboard, see the README) and a live session. Gates every admin mutation.
 */
export async function requireAdmin(ctx: AuthDbCtx) {
  return (await requireAdminCaller(ctx)).caller;
}

/** {@link requireAdmin}, answering the admin's profile (what their API keys belong to). */
export async function requireAdminProfile(ctx: AuthDbCtx) {
  return (await requireAdminCaller(ctx)).profile;
}
