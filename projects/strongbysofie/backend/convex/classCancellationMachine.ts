/**
 * A class Sofie cancels, as a state machine (`@convex-dev/state-machines`)
 * on its `classCancellations` row:
 *
 * - **`pending`**, born by `ADMIN_CANCELLED_CLASS` (`classCancellations.cancel`):
 *   for a short while (`undoWindowMs`: a minute, ten seconds on previews)
 *   nothing has happened yet. The site, the calendars and the booking form
 *   don't know of it, and nobody is emailed. She can take it back
 *   (`ADMIN_UNDID_CANCELLATION` → `undone`, final: the row stays, so the
 *   history keeps it, and the class can be cancelled again as a new row).
 * - **`cancelled`**, when the window passes (`UNDO_WINDOW_PASSED`, its
 *   timer): final. The course's pages and calendar files are purged from
 *   the CDN, and when she chose to email, its `emailParticipants` job writes
 *   one `class_cancelled` email per booking holding a place on that day
 *   *then* (someone who booked during the window too), each a
 *   `bookingEmail` machine of its own that tries it until it goes.
 *
 * Its history is kept by the `stateMachines` component, so when it was
 * cancelled (or taken back), by an admin, is never lost.
 */
import { defineMachine } from "@convex-dev/state-machines";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env } from "./_generated/server";
import { hasAdminProfile } from "./adminAccess";
import schema from "./schema";

/** How long Sofie may take a cancellation back in production, or when unsure. */
export const UNDO_WINDOW_MS = 60_000;

/** On a preview, where she (or a reviewer) tries it out: ten seconds. */
export const PREVIEW_UNDO_WINDOW_MS = 10_000;

/** How long a cancellation waits before anything happens, on this deployment. */
export function undoWindowMs(vercelEnv: string | undefined) {
  return vercelEnv === "preview" ? PREVIEW_UNDO_WINDOW_MS : UNDO_WINDOW_MS;
}

export const classCancellation = defineMachine(
  schema,
  {
    callers: { admin: "Only an admin can do that." },
    description:
      "A class Sofie cancels, with the reason: a short while to take it back, then cancelled for good, and the people booked on it emailed if she chose to.",
    events: {
      admin: {
        ADMIN_CANCELLED_CLASS: {
          emailParticipants: v.boolean(),
          message: v.union(v.string(), v.null()),
          reason: v.string(),
        },
        ADMIN_UNDID_CANCELLATION: {},
      },
    },
    name: "classCancellation",
    states: {
      cancelled: {
        description:
          "Cancelled, with its reason: the site, the calendars and the booking pages say so. Final.",
      },
      pending: {
        description:
          "Just cancelled: nothing has happened yet, and she can take it back until the window passes.",
        on: {
          ADMIN_UNDID_CANCELLATION: {
            description:
              "An admin took it back (classCancellations.undo) before anything happened: the class goes ahead.",
            effect: "undo",
            to: "undone",
          },
          UNDO_WINDOW_PASSED: {
            description:
              "The window passed: cancelled for good, the course's pages purged, and everyone booked on it now emailed, if she chose to.",
            effect: "commit",
            job: ["purgeCoursePages", "emailParticipants"],
            to: "cancelled",
          },
        },
        timers: {
          UNDO_WINDOW_PASSED: {
            at: "effectiveAt",
            description: "A minute after it was cancelled (ten seconds on previews).",
          },
        },
      },
      start: {
        on: {
          ADMIN_CANCELLED_CLASS: {
            description:
              "An admin cancelled the class (classCancellations.cancel): it waits a short while before anything happens.",
            effect: "cancel",
            to: "pending",
          },
        },
      },
      undone: {
        description: "Taken back before anything happened: the class goes ahead. Final.",
      },
    },
    table: "classCancellations",
  },
  {
    callers: { admin: async (ctx) => await hasAdminProfile(ctx) },
    effects: {
      cancel: async (_ctx, { event }) => {
        const at = Date.now();
        return {
          at,
          effectiveAt: at + undoWindowMs(env.VERCEL_ENV),
          emailParticipants: event.emailParticipants,
          kind: "pending",
          message: event.message,
          reason: event.reason,
        };
      },
      commit: async (_ctx, { state }) => ({
        at: Date.now(),
        emailParticipants: state.emailParticipants,
        kind: "cancelled",
        message: state.message,
        reason: state.reason,
      }),
      undo: async (_ctx, { state }) => ({
        at: Date.now(),
        emailParticipants: state.emailParticipants,
        kind: "undone",
        message: state.message,
        reason: state.reason,
      }),
    },
    jobs: {
      // Nested mutations: only the machines' internal builder may create the emails (a
      // server event), and the CDN's marks are written with the plain ctx.
      emailParticipants: async (ctx, { id, row }) => {
        if (row.state.emailParticipants) {
          await ctx.runMutation(internal.classCancellations.emailParticipants, {
            cancellationId: id,
            courseId: row.courseId,
            date: row.date,
            sessionId: row.sessionId,
          });
        }
      },
      purgeCoursePages: async (ctx) => {
        await ctx.runMutation(internal.classCancellations.purgeCoursePages, {});
      },
    },
  },
);
