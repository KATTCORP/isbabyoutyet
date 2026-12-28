/**
 * A booking, as two state machines on its row (`@convex-dev/state-machines`,
 * the library's "two independent things on one row"), and its emails as
 * machines of their own (`bookingEmailMachine.ts`), which these create and
 * hear from:
 *
 * - **`booking`** (`state`): its own lifecycle. Born `reserved`
 *   (`PARTICIPANT_BOOKED`), its places held; `paid` (`ADMIN_MARKED_PAID`,
 *   which requests the receipt), `free` (`ADMIN_LET_IN_FREE`: no receipt,
 *   an email that it's free instead) or `cancelled` (`ADMIN_CANCELLED`, which
 *   frees its places and stops its emails still being tried). Whether its
 *   confirmation arrived is the confirmation's to say: the page says "Du är
 *   bokad!" once it was delivered. While it hasn't arrived, the participant
 *   may give another address (`PARTICIPANT_CHANGED_EMAIL`): a new
 *   confirmation goes there, and the one before is `REPLACED`.
 * - **`adminNotice`** (`adminNoticeState`): whether the admins have heard of
 *   it. Born `pending`; `sent` when its confirmation settles (delivered or
 *   didn't arrive: `CONFIRMATION_SETTLED`, from the confirmation's machine)
 *   or 15 minutes after booking (`SETTLE_DEADLINE_PASSED`), whichever comes
 *   first, its `notifyAdmins` job emailing every admin once. Nothing goes
 *   back to `pending`, so it happens exactly once; a confirmation that fails
 *   later is a to-do on `/admin`, never a second email. A booking an admin
 *   marks paid, lets in free or cancels first needs no notice (`HANDLED_BY_ADMIN`:
 *   `skipped`).
 *
 * Events name what happened (a fact, or what a person did); what follows is
 * the transition's effect or job. The diagrams in the backend README are
 * drawn from these rules (`bookingMachine.test.ts` checks they are up to
 * date).
 */
import { defineMachine } from "@convex-dev/state-machines";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { hasAdminProfile } from "./adminAccess";
import { bookingEmail } from "./bookingEmailMachine";
import { receiptValidator } from "./bookingValidators";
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

/** The emails' states still being tried, which a cancelled booking stops (`BOOKING_CANCELLED`). */
const STILL_TRYING: ReadonlySet<string> = new Set(["retrying", "sending"]);

/** An admin acted on it before the admins' notice went: none is needed. */
const toldTheNotice = {
  event: "HANDLED_BY_ADMIN",
  machine: "adminNotice",
  onRefused: "ignore",
} as const satisfies { event: string; machine: string; onRefused: "ignore" };

export const booking = defineMachine(
  schema,
  {
    callers: {
      admin: "Only an admin can do that.",
      participant: "Only the booking form or the booking's own page can do that.",
    },
    description:
      "A booking: its places held from the form on, then paid, let in for free or cancelled. Its confirmation's progress is the confirmation's.",
    events: {
      admin: {
        ADMIN_CANCELLED: {},
        ADMIN_LET_IN_FREE: { byName: v.string() },
        ADMIN_MARKED_PAID: { receipt: receiptValidator },
      },
      participant: { PARTICIPANT_BOOKED: {}, PARTICIPANT_CHANGED_EMAIL: { to: v.string() } },
    },
    name: "booking",
    states: {
      cancelled: { description: "An admin cancelled it; its places are free again. Final." },
      free: {
        description:
          "An admin let the participant in for free: its places are kept, no receipt. Final.",
      },
      paid: { description: "Marked paid, with its receipt's fixed copy. Final." },
      reserved: {
        description: "Its places are held; not paid yet.",
        on: {
          ADMIN_CANCELLED: {
            description:
              "An admin cancelled it (bookings.cancel): its places are free again, and its emails still being tried stop.",
            effect: "cancel",
            sends: [
              { event: "BOOKING_CANCELLED", machine: "bookingEmail", onRefused: "ignore" },
              toldTheNotice,
            ],
            to: "cancelled",
          },
          ADMIN_LET_IN_FREE: {
            creates: { event: "FREE_REQUESTED", machine: "bookingEmail" },
            description:
              "An admin let the participant in for free (bookings.letInFree): no receipt; an email says it's free.",
            effect: "letInFree",
            sends: [toldTheNotice],
            to: "free",
          },
          ADMIN_MARKED_PAID: {
            creates: { event: "RECEIPT_REQUESTED", machine: "bookingEmail" },
            description:
              "An admin marked it paid (bookings.markPaid): the receipt is issued and emailed.",
            effect: "markPaid",
            sends: [toldTheNotice],
            to: "paid",
          },
          PARTICIPANT_CHANGED_EMAIL: {
            creates: { event: "CONFIRMATION_REQUESTED", machine: "bookingEmail" },
            description:
              "The participant gave another address on the booking's page: a new confirmation goes there, and the one before is replaced.",
            effect: "changeEmail",
            sends: [{ event: "REPLACED", machine: "bookingEmail", onRefused: "ignore" }],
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
      letInFree: async (_ctx, { create, event, id, row }) => {
        await create(
          bookingEmail,
          { bookingId: id, kind: "free", to: row.participant.email },
          { type: "FREE_REQUESTED" },
        );
        return { at: Date.now(), byName: event.byName, kind: "free" };
      },
      markPaid: async (_ctx, { create, event, id, row }) => {
        await create(
          bookingEmail,
          { bookingId: id, kind: "receipt", to: row.participant.email },
          { type: "RECEIPT_REQUESTED" },
        );
        return { at: Date.now(), kind: "paid", receipt: event.receipt };
      },
    },
    links: {
      // Its emails still being tried: they stop.
      "bookingEmail.BOOKING_CANCELLED": async ({ db, id }) =>
        (
          await db
            .query("bookingEmails")
            .withIndex("by_bookingId_and_kind", (q) => q.eq("bookingId", id))
            .order("desc")
            .take(20)
        )
          .filter((email) => STILL_TRYING.has(email.state.kind))
          .map((email) => email._id),
      // The confirmations before the new one, wherever they were left: they stop, or their to-do is handled.
      "bookingEmail.REPLACED": async ({ db, id }) =>
        (
          await db
            .query("bookingEmails")
            .withIndex("by_bookingId_and_kind", (q) =>
              q.eq("bookingId", id).eq("kind", "confirmation"),
            )
            .order("desc")
            .take(20)
        )
          .filter((email) => REPLACEABLE.has(email.state.kind))
          .map((email) => email._id),
      // The same row's notice.
      "adminNotice.HANDLED_BY_ADMIN": ({ id }) => id,
    },
  },
);

export const adminNotice = defineMachine(
  schema,
  {
    callers: { participant: "Only the booking form can do that." },
    description:
      "Whether the admins have heard of a booking: once, when its confirmation settles or 15 minutes after booking, whichever comes first.",
    events: {
      booking: { HANDLED_BY_ADMIN: {} },
      bookingEmail: { CONFIRMATION_SETTLED: {} },
      participant: { PARTICIPANT_BOOKED: {} },
    },
    field: "adminNoticeState",
    name: "adminNotice",
    states: {
      pending: {
        description: "The admins haven't heard of it yet.",
        on: {
          CONFIRMATION_SETTLED: {
            description:
              "Its confirmation was delivered, or didn't arrive: the admins hear of the booking now, saying which.",
            effect: "send",
            job: "notifyAdmins",
            to: "sent",
          },
          HANDLED_BY_ADMIN: {
            description:
              "An admin marked it paid, let it in free or cancelled it first: no notice needed.",
            effect: "skip",
            to: "skipped",
          },
          SETTLE_DEADLINE_PASSED: {
            description:
              "Its confirmation hasn't settled in 15 minutes: the admins hear of it anyway, saying where it is.",
            effect: "send",
            job: "notifyAdmins",
            to: "sent",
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
      sent: { description: "The admins' notification went. Final: never a second." },
      skipped: { description: "An admin acted on it before the notice was due. Final." },
      start: {
        on: {
          PARTICIPANT_BOOKED: {
            description: "Booked: the admins are to hear of it.",
            effect: "await",
            to: "pending",
          },
        },
      },
    },
    table: "bookings",
  },
  {
    callers: {
      // As the booking's: `bookings.start` checks the request first.
      participant: () => true,
    },
    effects: {
      await: async () => ({ kind: "pending" }),
      send: async () => ({ at: Date.now(), kind: "sent" }),
      skip: async () => ({ at: Date.now(), kind: "skipped" }),
    },
    jobs: {
      // A nested mutation: who the admins are is Better Auth's, which only a function can ask.
      notifyAdmins: async (ctx, { id }) => {
        await ctx.runMutation(internal.emailDeliveries.notifyAdmins, { bookingId: id });
      },
    },
  },
);
