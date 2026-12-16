/**
 * The nightly reset of the demo studios (`studios.isDemo`), like Is Baby Out
 * Yet?'s homepage demo: visitors book them for real during the day, and at
 * about 04:00 Stockholm time each one goes back to its seed, with its
 * history and upcoming sessions re-dated around the new day.
 *
 * Per studio ({@link runReset}), each step its own transaction:
 *
 * 1. {@link beginReset}: skips a studio a visitor used in the last hour
 *    (the next night catches it), else pauses its booking.
 * 2. {@link wipeBatch}, until done: deletes its waiting-list places,
 *    bookings, orders, clients and sessions, and offerings that aren't the
 *    seed's, a batch at a time.
 * 3. {@link restoreStudio}: settings, page and handles back as seeded, then
 *    the seed's offerings (same ids), sessions and clients.
 * 4. {@link seedBookings}, per offering, then {@link finishReset}: the
 *    seeded history and scenarios, booking reopened, `demoSeeds.seededAt`
 *    set.
 *
 * The studio's id, placeholder id, owner and `live` never change, so
 * manage URLs and the marketing site's links keep working. Re-running is
 * safe: a reset that stopped half-way leaves booking paused, and the next
 * run wipes and seeds from scratch.
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalAction, internalMutation } from "./_generated/server";
import type { ActionCtx, DatabaseReader, DatabaseWriter } from "./_generated/server";
import { DEMO_SEED_CONTENT } from "../src/seedStudios";
import type { DemoSeedKey } from "../src/seedStudios";
import { HOUR_MS, toZonedParts } from "../src/zonedTime";
import {
  restoreSeedStudio,
  sameTitle,
  seedCatalogue,
  seedOfferingBookings,
  seedScenarios,
} from "./seedStudio";
import { demoSeedKeyValidator } from "./validators";

/** A studio a visitor used more recently than this is left for the next night. */
export const RESET_INACTIVITY_MS = HOUR_MS;

/** The local hour the cron resets at, in {@link RESET_TIME_ZONE}. */
export const RESET_HOUR = 4;
export const RESET_TIME_ZONE = "Europe/Stockholm";

/** Rows one {@link wipeBatch} deletes, well inside a mutation's limits. */
const WIPE_BATCH = 256;

/** The studio's seed row, or null for a demo studio no seed has registered. */
async function demoSeedOf(
  db: DatabaseReader,
  studioId: Id<"studios">,
): Promise<Doc<"demoSeeds"> | null> {
  return await db
    .query("demoSeeds")
    .withIndex("by_studioId", (q) => q.eq("studioId", studioId))
    .unique();
}

/**
 * Records which seed a demo studio is made from (once). Seeds call it
 * whenever they make or find their studio.
 */
export async function registerDemoSeed(
  db: DatabaseWriter,
  opts: { seed: DemoSeedKey; studioId: Id<"studios"> },
): Promise<Doc<"demoSeeds">> {
  const existing = await demoSeedOf(db, opts.studioId);
  if (existing) {
    return existing;
  }
  const id = await db.insert("demoSeeds", {
    seed: opts.seed,
    seededAt: null,
    studioId: opts.studioId,
  });
  return (await db.get("demoSeeds", id))!;
}

/**
 * The instant after which a demo studio's rows are visitors': its last
 * full seed. 0 when it has none yet (or one is running), so everything
 * counts.
 */
export async function visitorRowsSince(
  db: DatabaseReader,
  studioId: Id<"studios">,
): Promise<number> {
  return (await demoSeedOf(db, studioId))?.seededAt ?? 0;
}

/** Bounds the activity scan; a day of visitors is far fewer. */
const ACTIVITY_SCAN = 500;

/**
 * When a visitor last did something at the studio since `since`: booked,
 * cancelled or queued. Null when nobody has.
 */
export async function newestVisitorActivity(
  db: DatabaseReader,
  opts: { since: number; studioId: Id<"studios"> },
): Promise<number | null> {
  const orders = await db
    .query("orders")
    .withIndex("by_studioId_and_createdAt", (q) =>
      q.eq("studioId", opts.studioId).gt("createdAt", opts.since),
    )
    .order("desc")
    .take(ACTIVITY_SCAN);
  const queued = await db
    .query("waitlistEntries")
    .withIndex("by_studioId_and_createdAt", (q) =>
      q.eq("studioId", opts.studioId).gt("createdAt", opts.since),
    )
    .order("desc")
    .first();
  const times = [
    ...orders.flatMap((order) => [order.createdAt, order.cancelledAt ?? 0]),
    queued?.createdAt ?? 0,
  ];
  const newest = Math.max(0, ...times);
  return newest > opts.since ? newest : null;
}

type DemoStudio = { seed: Doc<"demoSeeds">; studio: Doc<"studios"> };

/** The studio and its seed row, refusing anything that isn't a registered demo studio. */
async function requireDemoStudio(db: DatabaseReader, studioId: Id<"studios">): Promise<DemoStudio> {
  const studio = await db.get("studios", studioId);
  if (!studio?.isDemo) {
    throw new Error(`Refusing to reset studio ${studioId}: it isn't a demo studio.`);
  }
  const seed = await demoSeedOf(db, studioId);
  if (!seed) {
    throw new Error(`Refusing to reset studio ${studioId}: no seed is registered for it.`);
  }
  return { seed, studio };
}

const beginResultValidator = v.union(
  v.object({ kind: v.literal("started"), now: v.number(), seed: demoSeedKeyValidator }),
  v.object({ kind: v.literal("skipped"), lastActivityAt: v.number() }),
);

/**
 * Step 1: unless `force`, skips a studio with visitor activity in the last
 * {@link RESET_INACTIVITY_MS}; otherwise pauses booking for the reset and
 * fixes the instant the new seed is relative to.
 */
export const beginReset = internalMutation({
  args: { force: v.boolean(), studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const { seed, studio } = await requireDemoStudio(ctx.db, args.studioId);
    const now = Date.now();
    if (!args.force) {
      const lastActivityAt = await newestVisitorActivity(ctx.db, {
        since: seed.seededAt ?? 0,
        studioId: studio._id,
      });
      if (lastActivityAt !== null && lastActivityAt > now - RESET_INACTIVITY_MS) {
        return { kind: "skipped" as const, lastActivityAt };
      }
    }
    await ctx.db.patch("studios", studio._id, { bookingState: "paused" });
    await ctx.db.patch("demoSeeds", seed._id, { seededAt: null });
    return { kind: "started" as const, now, seed: seed.seed };
  },
  returns: beginResultValidator,
});

type WipedTable =
  | "bookings"
  | "customers"
  | "offerings"
  | "orders"
  | "sessions"
  | "waitlistEntries";

/** Deletes `rows` of one table; returns how many. */
async function deleteRows<Table extends WipedTable>(
  db: DatabaseWriter,
  opts: { rows: Array<Doc<Table>>; table: Table },
): Promise<number> {
  for (const row of opts.rows) {
    await db.delete(opts.table, row._id);
  }
  return opts.rows.length;
}

/**
 * Step 2: deletes the next {@link WIPE_BATCH} of the studio's visitor and
 * seeded rows, in an order that never leaves a booking without its order
 * or session. Offerings the seed has stay (with their ids); others go.
 * Returns whether the studio is clean.
 */
export const wipeBatch = internalMutation({
  args: { studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const { seed, studio } = await requireDemoStudio(ctx.db, args.studioId);
    const db = ctx.db;
    const studioId = studio._id;
    const seedTitles = DEMO_SEED_CONTENT[seed.seed].offerings.map((offering) => offering.title);
    // Each step deletes up to `limit` rows and says how many it did.
    const steps: Array<(limit: number) => Promise<number>> = [
      async (limit) =>
        await deleteRows(db, {
          rows: await db
            .query("waitlistEntries")
            .withIndex("by_studioId_and_createdAt", (q) => q.eq("studioId", studioId))
            .take(limit),
          table: "waitlistEntries",
        }),
      async (limit) =>
        await deleteRows(db, {
          rows: await db
            .query("bookings")
            .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
            .take(limit),
          table: "bookings",
        }),
      async (limit) =>
        await deleteRows(db, {
          rows: await db
            .query("orders")
            .withIndex("by_studioId_and_createdAt", (q) => q.eq("studioId", studioId))
            .take(limit),
          table: "orders",
        }),
      async (limit) =>
        await deleteRows(db, {
          rows: await db
            .query("customers")
            .withIndex("by_studioId_and_createdAt", (q) => q.eq("studioId", studioId))
            .take(limit),
          table: "customers",
        }),
      async (limit) =>
        await deleteRows(db, {
          rows: await db
            .query("sessions")
            .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
            .take(limit),
          table: "sessions",
        }),
      async (limit) => {
        // A studio has a few dozen offerings at most.
        const offerings = await db
          .query("offerings")
          .withIndex("by_studioId_and_status", (q) => q.eq("studioId", studioId))
          .take(200);
        const extra = offerings.filter(
          (offering) => !seedTitles.some((title) => sameTitle(title, offering.title)),
        );
        return await deleteRows(db, { rows: extra.slice(0, limit), table: "offerings" });
      },
    ];
    let budget = WIPE_BATCH;
    for (const step of steps) {
      if (budget === 0) {
        break;
      }
      budget -= await step(budget);
    }
    return { done: budget > 0 };
  },
  returns: v.object({ done: v.boolean() }),
});

/** Step 3: settings, page and handles as seeded, then offerings, sessions and clients. */
export const restoreStudio = internalMutation({
  args: { now: v.number(), studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const { seed, studio } = await requireDemoStudio(ctx.db, args.studioId);
    const content = DEMO_SEED_CONTENT[seed.seed];
    const restored = await restoreSeedStudio(ctx.db, { content, now: args.now, studio });
    await seedCatalogue(ctx.db, { content, now: args.now, studio: restored });
    return null;
  },
  returns: v.null(),
});

/** Step 4, per offering: its seeded bookings. */
export const seedBookings = internalMutation({
  args: { now: v.number(), offeringKey: v.string(), studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const { seed, studio } = await requireDemoStudio(ctx.db, args.studioId);
    return await seedOfferingBookings(ctx.db, {
      content: DEMO_SEED_CONTENT[seed.seed],
      now: args.now,
      offeringKey: args.offeringKey,
      studio,
    });
  },
  returns: v.boolean(),
});

/** Step 5: the scenarios and every client's totals, then booking reopens. */
export const finishReset = internalMutation({
  args: { now: v.number(), studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const { seed, studio } = await requireDemoStudio(ctx.db, args.studioId);
    const content = DEMO_SEED_CONTENT[seed.seed];
    await seedScenarios(ctx.db, { content, now: args.now, studio });
    await ctx.db.patch("studios", studio._id, { bookingState: content.bookingState });
    await ctx.db.patch("demoSeeds", seed._id, { seededAt: args.now });
    return null;
  },
  returns: v.null(),
});

export const resetResultValidator = v.union(
  v.object({ kind: v.literal("reset"), seededAt: v.number() }),
  v.object({ kind: v.literal("skipped"), lastActivityAt: v.number() }),
);
export type ResetResult = Infer<typeof resetResultValidator>;

/**
 * Resets one demo studio, step by step (see the module comment). `force`
 * skips the check for recent visitors: for a studio just made, or a manual
 * run.
 */
export async function runReset(
  ctx: Pick<ActionCtx, "runMutation">,
  opts: { force: boolean; studioId: Id<"studios"> },
): Promise<ResetResult> {
  const begun: Infer<typeof beginResultValidator> = await ctx.runMutation(
    internal.demoReset.beginReset,
    opts,
  );
  if (begun.kind === "skipped") {
    return begun;
  }
  const studioId = opts.studioId;
  // Each batch deletes rows or reports the studio clean, so this ends; a
  // day of visitors is a few batches.
  let clean = false;
  while (!clean) {
    clean = (await ctx.runMutation(internal.demoReset.wipeBatch, { studioId })).done;
  }
  await ctx.runMutation(internal.demoReset.restoreStudio, { now: begun.now, studioId });
  for (const offering of DEMO_SEED_CONTENT[begun.seed].offerings) {
    await ctx.runMutation(internal.demoReset.seedBookings, {
      now: begun.now,
      offeringKey: offering.key,
      studioId,
    });
  }
  await ctx.runMutation(internal.demoReset.finishReset, { now: begun.now, studioId });
  return { kind: "reset", seededAt: begun.now };
}

/**
 * Resets one demo studio now. For a manual run against a deployment:
 * `npx convex run demoReset:resetStudio '{"studioId": "…", "force": true}'`.
 */
export const resetStudio = internalAction({
  args: { force: v.boolean(), studioId: v.id("studios") },
  handler: async (ctx, args): Promise<ResetResult> => await runReset(ctx, args),
  returns: resetResultValidator,
});

/** Every registered demo studio: a handful (the demo, and the test coaches' on previews). */
export const demoStudioIds = internalMutation({
  args: {},
  handler: async (ctx) => {
    const seeds = await ctx.db.query("demoSeeds").take(50);
    return seeds.map((seed) => seed.studioId);
  },
  returns: v.array(v.id("studios")),
});

/**
 * Resets every demo studio that no visitor used in the last hour, one
 * after another. A studio that fails is logged and left for the next night;
 * the rest still run.
 */
export const resetAll = internalAction({
  args: { force: v.boolean() },
  handler: async (ctx, args) => {
    const studioIds: Array<Id<"studios">> = await ctx.runMutation(
      internal.demoReset.demoStudioIds,
      {},
    );
    let reset = 0;
    let skipped = 0;
    let failed = 0;
    for (const studioId of studioIds) {
      try {
        const result = await runReset(ctx, { force: args.force, studioId });
        if (result.kind === "reset") {
          reset += 1;
        } else {
          skipped += 1;
          console.info("demoReset.skipped_recent_visitor", {
            lastActivityAt: result.lastActivityAt,
            studioId,
          });
        }
      } catch (error) {
        failed += 1;
        console.error("demoReset.failed", { error: String(error), studioId });
      }
    }
    return { failed, reset, skipped };
  },
  returns: v.object({ failed: v.number(), reset: v.number(), skipped: v.number() }),
});

/** Whether `instant` falls in the reset hour, Stockholm time (DST included). */
export function isResetHour(instant: number): boolean {
  const hour = Number(toZonedParts(instant, RESET_TIME_ZONE).time.slice(0, 2));
  return hour === RESET_HOUR;
}

/**
 * The cron's entry point. Convex crons run in UTC, so it runs hourly and
 * does its work only in the hour starting 04:00 in Stockholm, summer and
 * winter alike.
 */
export const nightly = internalAction({
  args: {},
  handler: async (ctx) => {
    if (!isResetHour(Date.now())) {
      return null;
    }
    await ctx.runAction(internal.demoReset.resetAll, { force: false });
    return null;
  },
  returns: v.null(),
});
