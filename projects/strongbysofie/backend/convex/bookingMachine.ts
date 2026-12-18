/**
 * A booking, as a state machine (`@convex-dev/state-machines`): the `state`
 * of a `bookings` row, from the form to paid or cancelled. Its emails are
 * machines of their own (`bookingEmailMachine.ts`), which this one creates
 * and hears from:
 *
 * - **Reserved, then confirmed.** A booking is born `reserved` (`PARTICIPANT_BOOKED`):
 *   its places are held, and its confirmation is on its way. It is
 *   `confirmed` once the confirmation is delivered
 *   (`CONFIRMATION_DELIVERED`, which the confirmation's machine sends when
 *   it gets there), and only then does its page say "Du är bokad!".
 * - **The admins hear of it once.** When the confirmation settles
 *   (delivered, or didn't arrive), or 15 minutes after booking (the
 *   `SETTLE_DEADLINE_PASSED` timer), whichever comes first, the `notifyAdmins` job
 *   emails every admin, the confirmation's status in it. Only a step out of
 *   `reserved` does that, and nothing goes back there, so it happens
 *   exactly once: still unconfirmed, a booking the admins have heard of is
 *   `announced`. A confirmation that fails after that is a to-do on
 *   `/admin`, never a second email.
 * - **Another address.** While the confirmation hasn't arrived, the
 *   participant may give another address on the page (`PARTICIPANT_CHANGED_EMAIL`): a
 *   new confirmation goes there, and the old one is `REPLACED`.
 * - **Paid or cancelled**, by an admin (`ADMIN_MARKED_PAID` sends the receipt,
 *   `ADMIN_CANCELLED` frees the places). Both are final.
 *
 * Every state but `cancelled` holds the booking's places. The diagrams in
 * the backend README are drawn from these rules (`bookingMachine.test.ts`
 * checks they are up to date).
 */
import { defineMachine } from "@convex-dev/state-machines";
import type { JobCtx } from "@convex-dev/state-machines";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { DataModel, Id } from "./_generated/dataModel";
import { hasAdminProfile } from "./adminAccess";
import { bookingEmail } from "./bookingEmailMachine";
import { receiptValidator } from "./bookingValidators";
import type { BookingState } from "./bookingValidators";
import schema from "./schema";

/** At most how long after booking the admins hear of it, should its confirmation not settle first. */
export const NOTIFY_ADMINS_WITHIN_MS = 15 * 60_000;

/** The confirmation's states a newer one replaces (they take `REPLACED`): not on its way, or being retried. */
const REPLACEABLE: ReadonlySet<string> = new Set([
  "bounced",
  "complained",
  "failed",
  "gave_up",
  "rejected",
  "retrying",
  "suppressed",
]);

/** One transition in the rules, as `defineMachine` reads it. */
type Transition = {
  readonly creates?: { readonly event: string; readonly machine: string };
  readonly description?: string;
  readonly effect?: string;
  readonly sends?: ReadonlyArray<{
    readonly event: string;
    readonly machine: string;
    readonly onRefused: "ignore";
  }>;
  readonly to?: BookingState["kind"];
};

/** Another address for a confirmation that hasn't arrived: from `reserved` and `announced`, which it keeps. */
const changeEmail = {
  creates: { event: "CONFIRMATION_REQUESTED", machine: "bookingEmail" },
  description:
    "The participant gave another address on the booking's page: a new confirmation goes there, and the one before is replaced.",
  effect: "changeEmail",
  sends: [{ event: "REPLACED", machine: "bookingEmail", onRefused: "ignore" }],
} as const satisfies Transition;

/** An admin marked it paid: the receipt goes out. */
const markPaid = {
  creates: { event: "RECEIPT_REQUESTED", machine: "bookingEmail" },
  description: "An admin marked it paid (bookings.markPaid): the receipt is issued and emailed.",
  effect: "markPaid",
  to: "paid",
} as const satisfies Transition;

/** An admin cancelled it: its places are free again. */
const cancel = {
  description: "An admin cancelled it (bookings.cancel): its places are free again.",
  effect: "cancel",
  to: "cancelled",
} as const satisfies Transition;

/**
 * The `notifyAdmins` job: one email to every admin, saying where the
 * confirmation is (`emailDeliveries.notifyAdmins`). A nested mutation, as
 * only a function can read who the admins are (Better Auth's component),
 * and an effect can't call one.
 */
async function notifyAdmins(ctx: JobCtx<DataModel>, bookingId: Id<"bookings">) {
  await ctx.runMutation(internal.emailDeliveries.notifyAdmins, { bookingId });
}

/**
 * The `logSettled` job: how long the confirmation took from booking to
 * delivered or didn't arrive (`booking.confirmation_settled`: milliseconds,
 * outcome, attempts; never an address), for p50/p90/p99 in Sentry Logs
 * (backend README, Confirmation latency).
 */
async function logSettled(
  ctx: JobCtx<DataModel>,
  opts: { readonly emailId: string; readonly reference: string; readonly since: number },
) {
  const emailId = ctx.db.normalizeId("bookingEmails", opts.emailId);
  const email = emailId ? await ctx.db.get("bookingEmails", emailId) : null;
  if (!email) {
    return;
  }
  console.log("booking.confirmation_settled", {
    attempts: email.state.attempts,
    latencyMs: Math.max(0, email.state.at - opts.since),
    outcome: email.state.kind,
    reference: opts.reference,
  });
}

export const booking = defineMachine(
  schema,
  {
    callers: {
      admin: "Only an admin can do that.",
      participant: "Only the booking form or the booking's own page can do that.",
    },
    description:
      "A booking: its places held from the form on, confirmed once its confirmation arrives, then paid or cancelled. The admins hear of it once.",
    events: {
      admin: { ADMIN_CANCELLED: {}, ADMIN_MARKED_PAID: { receipt: receiptValidator } },
      bookingEmail: { CONFIRMATION_DELIVERED: {}, CONFIRMATION_FAILED: {} },
      participant: { PARTICIPANT_BOOKED: {}, PARTICIPANT_CHANGED_EMAIL: { to: v.string() } },
    },
    name: "booking",
    states: {
      announced: {
        description:
          "Still reserved, its confirmation not arrived yet, and the admins have heard of it.",
        on: {
          ADMIN_CANCELLED: cancel,
          ADMIN_MARKED_PAID: markPaid,
          CONFIRMATION_DELIVERED: {
            description: "The confirmation arrived, after the admins heard of the booking.",
            effect: "confirmAnnounced",
            job: "logSettled",
            to: "confirmed",
          },
          CONFIRMATION_FAILED: {
            description:
              "The confirmation didn't arrive: a to-do on /admin. The admins have heard already, so no second email.",
            job: "logSettled",
          },
          PARTICIPANT_CHANGED_EMAIL: changeEmail,
        },
      },
      cancelled: { description: "An admin cancelled it; its places are free again. Final." },
      confirmed: {
        description: 'Its confirmation arrived: "Du är bokad!". The admins have heard of it.',
        on: { ADMIN_CANCELLED: cancel, ADMIN_MARKED_PAID: markPaid },
      },
      paid: { description: "Marked paid, with its receipt's fixed copy. Final." },
      reserved: {
        description:
          "Its places are held and its confirmation is on its way; the admins haven't heard of it yet.",
        on: {
          ADMIN_CANCELLED: cancel,
          ADMIN_MARKED_PAID: markPaid,
          CONFIRMATION_DELIVERED: {
            description:
              "The confirmation arrived: confirmed, and the admins hear of it, delivered.",
            effect: "confirm",
            job: ["notifyAdmins", "logSettled"],
            to: "confirmed",
          },
          CONFIRMATION_FAILED: {
            description:
              "The confirmation didn't arrive: the admins hear of the booking now, with that in it.",
            effect: "announce",
            job: ["notifyAdmins", "logSettled"],
            to: "announced",
          },
          PARTICIPANT_CHANGED_EMAIL: changeEmail,
          SETTLE_DEADLINE_PASSED: {
            description:
              "Its confirmation hasn't settled in 15 minutes: the admins hear of it anyway, with where it is.",
            effect: "announce",
            job: "notifyAdmins",
            to: "announced",
          },
        },
        timers: {
          SETTLE_DEADLINE_PASSED: {
            after: NOTIFY_ADMINS_WITHIN_MS,
            at: "notifyBy",
            description: "15 minutes after booking.",
          },
        },
      },
      start: {
        on: {
          PARTICIPANT_BOOKED: {
            description:
              "bookings.start checked the request, the rate limits and the places left: they are held, and its confirmation is queued.",
            effect: "book",
            to: "reserved",
          },
        },
      },
    },
    table: "bookings",
  },
  {
    callers: {
      admin: async (ctx) => await hasAdminProfile(ctx),
      // The form's request and the page's token are checked by the mutations that send these.
      participant: () => true,
    },
    effects: {
      announce: async (_ctx, { state }) => ({
        adminNotifiedAt: Date.now(),
        kind: "announced",
        since: state.since,
      }),
      book: async () => ({ kind: "reserved", since: Date.now() }),
      cancel: async () => ({ at: Date.now(), kind: "cancelled" }),
      changeEmail: async (_ctx, { create, event, id, state }) => {
        await create(
          bookingEmail,
          { bookingId: id, kind: "confirmation", to: event.to },
          { type: "CONFIRMATION_REQUESTED" },
        );
        return state;
      },
      confirm: async () => {
        const now = Date.now();
        return { adminNotifiedAt: now, at: now, kind: "confirmed" };
      },
      confirmAnnounced: async (_ctx, { state }) => ({
        adminNotifiedAt: state.adminNotifiedAt,
        at: Date.now(),
        kind: "confirmed",
      }),
      markPaid: async (_ctx, { create, event, id, row }) => {
        await create(
          bookingEmail,
          { bookingId: id, kind: "receipt", to: row.participant.email },
          { type: "RECEIPT_REQUESTED" },
        );
        return { at: Date.now(), kind: "paid", receipt: event.receipt };
      },
    },
    jobs: {
      logSettled: async (ctx, { from, row, state }) =>
        await logSettled(ctx, {
          emailId: from.id,
          reference: row.reference,
          since: state.since,
        }),
      notifyAdmins: async (ctx, { id }) => await notifyAdmins(ctx, id),
    },
    links: {
      // The confirmation before the new one, wherever it was left: it stops, or its to-do is handled.
      "bookingEmail.REPLACED": async ({ db, id }) => {
        const confirmations = await db
          .query("bookingEmails")
          .withIndex("by_bookingId_and_kind", (q) =>
            q.eq("bookingId", id).eq("kind", "confirmation"),
          )
          .take(20);
        return confirmations
          .filter((email) => REPLACEABLE.has(email.state.kind))
          .map((email) => email._id);
      },
    },
  },
);
