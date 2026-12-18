/**
 * Admins' personal access tokens for the MCP server (see `mcp.ts` and the
 * README's "MCP server"), managed at `/admin/advanced/api-keys` while signed in. An
 * MCP token can't call these: a token is made and revoked by a person.
 */
import { ConvexError, v } from "convex/values";
import {
  MAX_ACTIVE_MCP_TOKENS,
  MCP_TOKEN_NAME_MAX,
  mcpTokenExpiresAt,
  mcpTokenPrefix,
  mcpTokenState,
  hashMcpToken,
  newMcpToken,
} from "../src/mcpTokens";
import type { McpTokenProblem } from "../src/mcpTokens";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { adminProfile, requireAdminProfile } from "./adminAccess";
import { mcpCallOutcomeValidator, mcpToolNameValidator } from "./mcpValidators";

/** More tokens than an admin will ever make; lists stop here. */
const MAX_LISTED_TOKENS = 100;

/** How many of an admin's latest calls "Senaste API-anrop" shows. */
const MAX_LISTED_CALLS = 30;

/** How many of a call's courses it names; the rest are counted. */
const MAX_NAMED_COURSES = 5;

/** What `create` throws, as `ConvexError` data. */
export type McpTokenRejection = { code: "TOKEN_REJECTED"; problem: McpTokenProblem };

function rejectToken(problem: McpTokenProblem): never {
  const rejection: McpTokenRejection = { code: "TOKEN_REJECTED", problem };
  throw new ConvexError(rejection);
}

async function tokensOf(ctx: Pick<QueryCtx, "db">, profileId: Id<"userProfiles">) {
  return await ctx.db
    .query("mcpTokens")
    .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
    .order("desc")
    .take(MAX_LISTED_TOKENS);
}

const tokenViewValidator = v.object({
  createdAt: v.number(),
  expiresAt: v.union(v.number(), v.null()),
  id: v.id("mcpTokens"),
  lastUsedAt: v.union(v.number(), v.null()),
  name: v.string(),
  prefix: v.string(),
  revokedAt: v.union(v.number(), v.null()),
});

/**
 * Admins: their own tokens, newest first, revoked and expired ones
 * included. Never the token or its hash. `null` for anyone else.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const profile = await adminProfile(ctx);
    if (profile === null) {
      return null;
    }
    const tokens = await tokensOf(ctx, profile._id);
    return tokens.map((token) => ({
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      id: token._id,
      lastUsedAt: token.lastUsedAt,
      name: token.name,
      prefix: token.prefix,
      revokedAt: token.revokedAt,
    }));
  },
  returns: v.union(v.array(tokenViewValidator), v.null()),
});

const callViewValidator = v.object({
  at: v.number(),
  courseCount: v.number(),
  // The first few courses the call was about; `title` is `null` for one
  // that has since been deleted.
  courses: v.array(v.object({ id: v.id("courses"), title: v.union(v.string(), v.null()) })),
  id: v.id("mcpAuditLog"),
  outcome: mcpCallOutcomeValidator,
  problems: v.array(v.string()),
  token: v.object({ name: v.string(), prefix: v.string() }),
  tool: mcpToolNameValidator,
});

/** The Swedish title of a live course, `null` for a deleted one. */
async function liveTitle(ctx: Pick<QueryCtx, "db">, id: Id<"courses">) {
  const course = await ctx.db.get("courses", id);
  return course && course.deletedAt === null ? course.title.sv : null;
}

/**
 * Admins: the latest calls their tokens made to the MCP server's tools,
 * newest first ("Senaste API-anrop"). `null` for anyone else.
 */
export const recentCalls = query({
  args: {},
  handler: async (ctx) => {
    const profile = await adminProfile(ctx);
    if (profile === null) {
      return null;
    }
    const calls = await ctx.db
      .query("mcpAuditLog")
      .withIndex("by_profileId", (q) => q.eq("profileId", profile._id))
      .order("desc")
      .take(MAX_LISTED_CALLS);
    const tokens = new Map<Id<"mcpTokens">, Doc<"mcpTokens"> | null>();
    return await Promise.all(
      calls.map(async (call) => {
        if (!tokens.has(call.tokenId)) {
          tokens.set(call.tokenId, await ctx.db.get("mcpTokens", call.tokenId));
        }
        const token = tokens.get(call.tokenId);
        const named = call.courseIds.slice(0, MAX_NAMED_COURSES);
        return {
          at: call._creationTime,
          courseCount: call.courseIds.length,
          courses: await Promise.all(
            named.map(async (id) => ({ id, title: await liveTitle(ctx, id) })),
          ),
          id: call._id,
          outcome: call.outcome,
          problems: call.problems,
          token: { name: token?.name ?? "", prefix: token?.prefix ?? "" },
          tool: call.tool,
        };
      }),
    );
  },
  returns: v.union(v.array(callViewValidator), v.null()),
});

/** How long a new token lasts, in days (`MCP_TOKEN_LIFETIMES`); `null` never expires. */
const lifetimeValidator = v.union(v.literal(30), v.literal(90), v.literal(365), v.null());

/**
 * Admins: make a token, named so they can tell it apart. Answers the token
 * itself, the only time anything does: only its hash is stored. Throws
 * `TOKEN_REJECTED` with `NAME_INVALID` (empty or over 60 characters) or
 * `TOO_MANY_TOKENS` (ten that still work).
 */
export const create = mutation({
  args: { lifetimeDays: lifetimeValidator, name: v.string() },
  handler: async (ctx, args) => {
    const profile = await requireAdminProfile(ctx);
    const name = args.name.trim();
    if (name.length === 0 || name.length > MCP_TOKEN_NAME_MAX) {
      rejectToken("NAME_INVALID");
    }
    const now = Date.now();
    const tokens = await tokensOf(ctx, profile._id);
    const active = tokens.filter((token) => mcpTokenState({ now, token }) === "active");
    if (active.length >= MAX_ACTIVE_MCP_TOKENS) {
      rejectToken("TOO_MANY_TOKENS");
    }
    const token = newMcpToken();
    const expiresAt = mcpTokenExpiresAt({ createdAt: now, lifetime: args.lifetimeDays });
    const id = await ctx.db.insert("mcpTokens", {
      createdAt: now,
      expiresAt,
      lastUsedAt: null,
      name,
      prefix: mcpTokenPrefix(token),
      profileId: profile._id,
      rateWindowCalls: 0,
      rateWindowStartedAt: now,
      revokedAt: null,
      tokenHash: await hashMcpToken(token),
    });
    return { expiresAt, id, prefix: mcpTokenPrefix(token), token };
  },
  returns: v.object({
    expiresAt: v.union(v.number(), v.null()),
    id: v.id("mcpTokens"),
    prefix: v.string(),
    token: v.string(),
  }),
});

/**
 * Admins: revoke one of their own tokens. It stops working at once: the
 * next call with it gets `401`. Revoking a revoked token changes nothing.
 * Throws `{ code: "TOKEN_NOT_FOUND" }` for a token that isn't theirs.
 */
export const revoke = mutation({
  args: { id: v.id("mcpTokens") },
  handler: async (ctx, args) => {
    const profile = await requireAdminProfile(ctx);
    const token = await ctx.db.get("mcpTokens", args.id);
    if (!token || token.profileId !== profile._id) {
      throw new ConvexError({ code: "TOKEN_NOT_FOUND" });
    }
    if (token.revokedAt === null) {
      await ctx.db.patch("mcpTokens", token._id, { revokedAt: Date.now() });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Revokes every token of the Better Auth user `userId` that isn't revoked
 * yet, expired ones included. Run when a password reset completes
 * (`auth.ts`), next to Better Auth revoking the account's sessions: a reset
 * is how someone takes their account back, and a key made by whoever was
 * in it must not outlive that. Answers how many it revoked.
 */
export const revokeAllForAuthUser = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();
    if (!profile) {
      return 0;
    }
    const now = Date.now();
    let revoked = 0;
    for await (const token of ctx.db
      .query("mcpTokens")
      .withIndex("by_profileId", (q) => q.eq("profileId", profile._id))) {
      if (token.revokedAt === null) {
        await ctx.db.patch("mcpTokens", token._id, { revokedAt: now });
        revoked += 1;
      }
    }
    return revoked;
  },
  returns: v.number(),
});
