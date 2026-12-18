/**
 * The app's state machines (`@convex-dev/state-machines`), checked together
 * when the app loads: `booking` and `adminNotice` on a booking's row
 * (`bookingMachine.ts`) and `bookingEmail` (`bookingEmailMachine.ts`), which
 * talk to each other. Code that moves a machine (creates a row or
 * sends it an event) is built with these builders instead of
 * `./_generated/server`'s: their `ctx.db` refuses to write a machine's
 * `state` directly, and their internal ctx may send `server` events. The
 * `stateMachines` component (`convex.config.ts`) keeps each row's history
 * and runs the timers' loop, which calls back the functions exported here.
 */
import { defineMachines } from "@convex-dev/state-machines";
import type { Machines } from "@convex-dev/state-machines";
import { components, internal } from "./_generated/api";
import { bookingEmail } from "./bookingEmailMachine";
import { adminNotice, booking } from "./bookingMachine";
import schema from "./schema";

export const machines: Machines<typeof schema> = defineMachines(
  schema,
  [adminNotice, booking, bookingEmail],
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
