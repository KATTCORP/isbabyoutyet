/**
 * The app's state machines (`@convex-dev/state-machines`), checked together
 * when the app loads: `booking` and `adminNotice` on a booking's row
 * (`bookingMachine.ts`) and `bookingEmail` (`bookingEmailMachine.ts`), which
 * talk to each other, and `classCancellation` on a cancelled class's row
 * (`classCancellationMachine.ts`). Code that moves a machine (creates a row or
 * sends it an event) is built with these builders instead of
 * `./_generated/server`'s: their `ctx.db` refuses to write a machine's
 * `state` directly, and their internal ctx may send `server` events. The
 * `stateMachines` component (`convex.config.ts`) keeps each row's history
 * and runs the timers' loop, which calls back the functions exported here.
 */
import { defineMachines } from "@convex-dev/state-machines";
import type { Machines } from "@convex-dev/state-machines";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { bookingEmail } from "./bookingEmailMachine";
import { adminNotice, booking } from "./bookingMachine";
import { classCancellation } from "./classCancellationMachine";
import schema from "./schema";

export const machines: Machines<typeof schema> = defineMachines(
  schema,
  [adminNotice, booking, bookingEmail, classCancellation],
  {
    component: components.stateMachines,
    functions: internal.machines,
  },
);

export const { internalMutation, mutation } = machines;

// The timers' loop (`deliverEvent`, `findDueTimers`, `deliverDueTimers`)
// and, for an operator: the timers whose step is failing, trying them again,
// waking the loop, and pruning history.
export const {
  deliverDueTimers,
  deliverEvent,
  findDueTimers,
  listFailingTimers,
  pruneHistory,
  retryFailingTimers,
  wakeTimerLoop,
} = machines.defineFunctions();

/** How long the machines' history is kept: 13 months, so the admin's activity log covers a year. */
const HISTORY_KEPT_MS = 396 * 24 * 60 * 60_000;

/**
 * Daily (`crons.ts`): the history older than {@link HISTORY_KEPT_MS}, a
 * batch at a time (`pruneHistory`), scheduling itself again while more is
 * left. Answers how many steps went.
 */
export const pruneOldHistory = internalMutation({
  args: {},
  handler: async (ctx) => {
    const pruned = await machines.pruneHistory(ctx, { before: Date.now() - HISTORY_KEPT_MS });
    if (pruned.more) {
      await ctx.scheduler.runAfter(0, internal.machines.pruneOldHistory, {});
    }
    return pruned.deleted;
  },
  returns: v.number(),
});
