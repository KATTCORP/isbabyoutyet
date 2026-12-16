import { customCtx, customMutation, customQuery } from "convex-helpers/server/customFunctions";
import { wrapDatabaseReader, wrapDatabaseWriter } from "convex-helpers/server/rowLevelSecurity";
import type { RLSConfig, Rules } from "convex-helpers/server/rowLevelSecurity";
import { ConvexError, v } from "convex/values";
import type { PropertyValidators } from "convex/values";
import type { DataModel, Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { DatabaseReader, QueryCtx } from "./_generated/server";
import type { StudioErrorCode, StudioErrorData } from "../src/errors";
import { appIdentity } from "./authIdentity";

/** A `ConvexError` the web app can translate by `code`. */
export function studioError(code: StudioErrorCode, message: string) {
  const data: StudioErrorData = { code, message };
  return new ConvexError(data);
}

export type Coach = {
  tokenIdentifier: string;
  /** Better Auth user id; `studioMembers.userId`. */
  userId: string;
};

/** The signed-in coach, or a `NOT_AUTHENTICATED` error. */
export async function requireCoach(ctx: Pick<QueryCtx, "auth">): Promise<Coach> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw studioError("NOT_AUTHENTICATED", "Sign in first.");
  }
  const caller = appIdentity(identity);
  return { tokenIdentifier: caller.tokenIdentifier, userId: caller.authUserId };
}

/** Tables whose rows belong to one studio through `studioId`. */
type TenantTable =
  | "bookings"
  | "customers"
  | "offerings"
  | "orders"
  | "sessions"
  | "studioMembers"
  | "studioPages"
  | "waitlistEntries";

/** What the row rules receive as their context (they only compare ids). */
type RuleCtx = Pick<QueryCtx, "auth">;

/** The same check for reading, changing and inserting a tenant row. */
type TenantRule = {
  insert: (ctx: RuleCtx, doc: { studioId: Id<"studios"> }) => Promise<boolean>;
  modify: (ctx: RuleCtx, doc: { studioId: Id<"studios"> }) => Promise<boolean>;
  read: (ctx: RuleCtx, doc: { studioId: Id<"studios"> }) => Promise<boolean>;
};

function sameStudio(studioId: Id<"studios">) {
  return async (_ctx: RuleCtx, doc: { studioId: Id<"studios"> }) => doc.studioId === studioId;
}

/**
 * Row rules for one studio: tenant rows of other studios read as missing and
 * refuse writes, and only this studio's own `studios` row is visible.
 * `studioHandles` stay readable across studios, because claiming a handle
 * must see every studio's names; writes are still limited to this studio.
 */
export function tenantRules(studioId: Id<"studios">): Rules<RuleCtx, DataModel> {
  const own = sameStudio(studioId);
  const tenant: TenantRule = { insert: own, modify: own, read: own };
  const tables = {
    bookings: tenant,
    customers: tenant,
    offerings: tenant,
    orders: tenant,
    sessions: tenant,
    studioMembers: tenant,
    studioPages: tenant,
    waitlistEntries: tenant,
  } satisfies Record<TenantTable, TenantRule>;
  return {
    ...tables,
    studioHandles: { insert: own, modify: own, read: async () => true },
    // No insert rule: under the deny-by-default policy, studios are never
    // created through a tenant db.
    studios: {
      modify: async (_ctx, doc) => doc._id === studioId,
      read: async (_ctx, doc) => doc._id === studioId,
    },
  };
}

async function requireMembership(
  ctx: Pick<QueryCtx, "auth" | "db">,
  studioId: Id<"studios">,
): Promise<{ coach: Coach; membership: Doc<"studioMembers">; studio: Doc<"studios"> }> {
  const coach = await requireCoach(ctx);
  const studio = await ctx.db.get("studios", studioId);
  if (!studio) {
    throw studioError("NOT_FOUND", "No such studio.");
  }
  const membership = await ctx.db
    .query("studioMembers")
    .withIndex("by_studioId_and_userId", (q) =>
      q.eq("studioId", studioId).eq("userId", coach.userId),
    )
    .unique();
  if (!membership) {
    throw studioError("FORBIDDEN", "You don't run this studio.");
  }
  return { coach, membership, studio };
}

/** Tables without a rule (`userProfiles`) are closed to tenant functions. */
export const DENY_BY_DEFAULT: RLSConfig = { defaultPolicy: "deny" };

const studioArgs = { studioId: v.id("studios") } satisfies PropertyValidators;

/**
 * A query for one studio's owner: takes `studioId`, checks the caller's
 * membership, and gives the handler `ctx.studio` plus a `ctx.db` that hides
 * every other studio's rows.
 */
export const studioQuery = customQuery(query, {
  args: studioArgs,
  input: async (ctx, args) => {
    const access = await requireMembership(ctx, args.studioId);
    const db = wrapDatabaseReader(ctx, ctx.db, tenantRules(args.studioId), DENY_BY_DEFAULT);
    return { args: {}, ctx: { ...access, db } };
  },
});

/** {@link studioQuery} for writes: other studios' rows can't be read or written. */
export const studioMutation = customMutation(mutation, {
  args: studioArgs,
  input: async (ctx, args) => {
    const access = await requireMembership(ctx, args.studioId);
    const db = wrapDatabaseWriter(ctx, ctx.db, tenantRules(args.studioId), DENY_BY_DEFAULT);
    return { args: {}, ctx: { ...access, db } };
  },
});

/** A signed-in coach, before any studio is involved (my studios, create one). */
export const coachQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ coach: await requireCoach(ctx) })),
);

export const coachMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ coach: await requireCoach(ctx) })),
);

/**
 * A row of this studio, or `NOT_FOUND`. Under the tenant `db` a row of
 * another studio reads as missing, so it gets the same error.
 */
export async function getOwn<T extends TenantTable>(
  db: DatabaseReader,
  opts: { id: Id<T>; table: T },
): Promise<Doc<T>> {
  const doc = await db.get(opts.table, opts.id);
  if (!doc) {
    throw studioError("NOT_FOUND", `No such ${opts.table} row.`);
  }
  return doc;
}
