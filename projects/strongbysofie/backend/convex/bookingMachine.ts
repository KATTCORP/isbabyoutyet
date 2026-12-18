/**
 * A booking, as two state machines on its row (`@convex-dev/state-machines`,
 * the library's "two independent things on one row"), and its emails as
 * machines of their own (`bookingEmailMachine.ts`), which these create and
 * hear from:
 *
 * - **`booking`** (`state`): its own lifecycle. Pay to confirm: born
 *   `requestingPayment` (`PARTICIPANT_BOOKED`), its places held while a
 *   Swish payment request is sent (`requestPayment` job), then
 *   `awaitingPayment` once Swish has it (`SWISH_REQUEST_CREATED`). Swish's
 *   answers, read back over mutual TLS after its callback or the scheduled
 *   checks (`swish.ts`), move it on: `paid` (`SWISH_REPORTED_PAID`, with
 *   its receipt; the confirmation goes to its email, if it has one), or
 *   `paymentFailed` / `expired`, which free its places until the participant
 *   tries again from the booking's page (`PARTICIPANT_RETRIED`). Nobody
 *   paying in time is the `PAYMENT_WINDOW_PASSED` timer. An email may be
 *   given on the page at any point (`PARTICIPANT_GAVE_EMAIL`): a paid
 *   booking's confirmation goes there, and one that didn't arrive is
 *   `REPLACED`. `reserved` is a booking from before Swish payments (legacy),
 *   which an admin marks paid by hand (`ADMIN_MARKED_PAID`) or cancels.
 * - **`adminNotice`** (`adminNoticeState`): whether the admins have heard of
 *   it. Born `awaitingPayment`: nothing until it is paid
 *   (`PAYMENT_CONFIRMED`). Then, with an email, `pending` until its
 *   confirmation settles (`CONFIRMATION_SETTLED`) or 15 minutes pass
 *   (`SETTLE_DEADLINE_PASSED`), whichever comes first; without one, at
 *   once. Its `notifyAdmins` job emails every admin once. A booking an admin
 *   marks paid or cancels first needs no notice (`HANDLED_BY_ADMIN`:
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
import type { Doc } from "./_generated/dataModel";
import { hasAdminProfile } from "./adminAccess";
import { bookingEmail } from "./bookingEmailMachine";
import { receiptValidator } from "./bookingValidators";
import type { BookingState } from "./bookingValidators";
import schema from "./schema";

/** At most how long after it is paid the admins hear of a booking, should its confirmation not settle first. */
export const NOTIFY_ADMINS_WITHIN_MS = 15 * 60_000;

/**
 * How long one attempt to pay holds its places: Swish lets a payment request
 * be paid for 3 minutes, so a minute more for a callback or a check to
 * report it.
 */
export const PAYMENT_WINDOW_MS = 4 * 60_000;

/**
 * When `swish.checkPayment` reads the request back after Swish took it, in
 * case its callback never comes: soon, then later, and once after Swish's
 * own 3 minutes have passed (when its answer is final).
 */
export const PAYMENT_CHECKS_AFTER_MS = [5000, 20_000, 60_000, 190_000] as const;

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

/** Whether a booking has an email for its confirmation. */
function hasEmail(row: Pick<Doc<"bookings">, "participant">) {
  return row.participant.contact.kind === "email";
}

/** An admin acted on it before the admins' notice went: none is needed. */
const toldTheNotice = {
  event: "HANDLED_BY_ADMIN",
  machine: "adminNotice",
  onRefused: "ignore",
} as const satisfies { event: string; machine: string; onRefused: "ignore" };

/** It is paid: the admins are to hear of it. */
const toldPaid = {
  event: "PAYMENT_CONFIRMED",
  machine: "adminNotice",
  onRefused: "ignore",
} as const satisfies { event: string; machine: string; onRefused: "ignore" };

/** A transition's rules, as the machine below takes them. */
type Transition = {
  readonly creates?: { readonly event: string; readonly machine: string };
  readonly description?: string;
  readonly effect?: string;
  readonly guard?: string;
  readonly job?: string;
  readonly sends?: ReadonlyArray<{
    readonly event: string;
    readonly machine: string;
    readonly onRefused: "ignore";
  }>;
  readonly to?: BookingState["kind"];
};

/** An admin cancelled it: its places are free, and the admins need no notice. */
const cancelled = {
  description: "An admin cancelled it (bookings.cancel): its places are free again.",
  effect: "cancel",
  sends: [toldTheNotice],
  to: "cancelled",
} as const satisfies Transition;

/** An email given on the page while it isn't paid: noted, and its confirmation goes there once it is. */
const emailNoted = {
  description:
    "The participant gave an email on the booking's page: the confirmation goes there once it is paid.",
  effect: "noteEmail",
} as const satisfies Transition;

/** What Swish says about the request while it is live. */
const swishAnswers = {
  PAYMENT_WINDOW_PASSED: {
    description: "Nobody paid in time: its places are free, and the participant may try again.",
    effect: "expire",
    to: "expired",
  },
  SWISH_REPORTED_DECLINED: {
    description: "The payer said no in the Swish app: its places are free.",
    effect: "decline",
    guard: "forThisRequest",
    to: "paymentFailed",
  },
  SWISH_REPORTED_ERROR: {
    description:
      "Swish ended the request, or its answer didn't match what was sent: never paid, its places are free.",
    effect: "fail",
    guard: "forThisRequest",
    to: "paymentFailed",
  },
  SWISH_REPORTED_EXPIRED: {
    description: "Swish says nobody paid in time (TM01): its places are free.",
    effect: "expire",
    guard: "forThisRequest",
    to: "expired",
  },
} as const satisfies Record<string, Transition>;

/**
 * Swish reports it paid: the receipt is issued, the confirmation (with it)
 * goes to its email when it has one, and the admins are to hear of it. Also
 * from `paymentFailed` and `expired`, for the same request: the money moved
 * all the same.
 */
const paidBySwish = [
  {
    creates: { event: "CONFIRMATION_REQUESTED", machine: "bookingEmail" },
    description: "Paid, with an email: the confirmation, with the receipt, goes there.",
    effect: "paidWithEmail",
    guard: "forThisRequestWithEmail",
    sends: [toldPaid],
    to: "paid",
  },
  {
    description: "Paid, without an email: the booking's page shows the receipt.",
    effect: "paid",
    guard: "forThisRequest",
    sends: [toldPaid],
    to: "paid",
  },
] as const satisfies ReadonlyArray<Transition>;

/** The participant tries to pay again: a new request, if places are still free. */
const retried = {
  description:
    "The participant tried again from the booking's page (bookings.retryPayment, which checked the places): a new Swish request.",
  effect: "requestAgain",
  job: "requestPayment",
  to: "requestingPayment",
} as const satisfies Transition;

export const booking = defineMachine(
  schema,
  {
    callers: {
      admin: "Only an admin can do that.",
      participant: "Only the booking form or the booking's own page can do that.",
    },
    description:
      "A booking: its places held while it is paid with Swish, then paid (confirmed) or given back. Its confirmation's progress is the confirmation's.",
    events: {
      admin: { ADMIN_CANCELLED: {}, ADMIN_MARKED_PAID: { receipt: receiptValidator } },
      participant: {
        PARTICIPANT_BOOKED: { instructionId: v.string(), payeeAlias: v.string() },
        PARTICIPANT_GAVE_EMAIL: { to: v.string() },
        PARTICIPANT_RETRIED: { instructionId: v.string(), payeeAlias: v.string() },
      },
      server: {
        SWISH_REPORTED_DECLINED: { instructionId: v.string() },
        SWISH_REPORTED_ERROR: { code: v.string(), instructionId: v.string() },
        SWISH_REPORTED_EXPIRED: { instructionId: v.string() },
        SWISH_REPORTED_PAID: { instructionId: v.string(), receipt: receiptValidator },
        SWISH_REQUEST_CREATED: { instructionId: v.string(), token: v.string() },
        SWISH_REQUEST_REFUSED: { code: v.string(), instructionId: v.string() },
      },
    },
    guards: {
      forThisRequest: "That answer is about another payment request.",
      forThisRequestWithEmail: "That answer is about another payment request, or it has no email.",
      withEmail: "It has no email.",
    },
    name: "booking",
    states: {
      awaitingPayment: {
        description:
          "Swish has the payment request; its places are held until it is paid or runs out.",
        on: {
          ADMIN_CANCELLED: cancelled,
          PARTICIPANT_GAVE_EMAIL: emailNoted,
          SWISH_REPORTED_PAID: paidBySwish,
          ...swishAnswers,
        },
        timers: {
          PAYMENT_WINDOW_PASSED: {
            at: "expiresAt",
            description: "4 minutes after the attempt to pay began.",
          },
        },
      },
      cancelled: { description: "An admin cancelled it; its places are free again. Final." },
      expired: {
        description: "Nobody paid in time; its places are free. The participant may try again.",
        on: {
          ADMIN_CANCELLED: cancelled,
          PARTICIPANT_GAVE_EMAIL: emailNoted,
          PARTICIPANT_RETRIED: retried,
          SWISH_REPORTED_PAID: paidBySwish,
        },
      },
      paid: {
        description: "Paid, with its receipt's fixed copy: the booking is confirmed. Final.",
        on: {
          PARTICIPANT_GAVE_EMAIL: {
            creates: { event: "CONFIRMATION_REQUESTED", machine: "bookingEmail" },
            description:
              "The participant gave an email on the booking's page (none before, or the last didn't arrive): the confirmation, with the receipt, goes there, and the one before is replaced.",
            effect: "sendConfirmation",
            sends: [{ event: "REPLACED", machine: "bookingEmail", onRefused: "ignore" }],
          },
        },
      },
      paymentFailed: {
        description:
          "Swish ended the request unpaid; its places are free. The participant may try again.",
        on: {
          ADMIN_CANCELLED: cancelled,
          PARTICIPANT_GAVE_EMAIL: emailNoted,
          PARTICIPANT_RETRIED: retried,
          SWISH_REPORTED_PAID: paidBySwish,
        },
      },
      requestingPayment: {
        description: "Its places are held while the Swish payment request is sent.",
        on: {
          ADMIN_CANCELLED: cancelled,
          PARTICIPANT_GAVE_EMAIL: emailNoted,
          PAYMENT_WINDOW_PASSED: swishAnswers.PAYMENT_WINDOW_PASSED,
          SWISH_REQUEST_CREATED: {
            description: "Swish took the request: the payer opens it in the Swish app.",
            effect: "awaitPayment",
            guard: "forThisRequest",
            job: "scheduleChecks",
            to: "awaitingPayment",
          },
          SWISH_REQUEST_REFUSED: {
            description: "Swish refused the request: its places are free.",
            effect: "refuse",
            guard: "forThisRequest",
            to: "paymentFailed",
          },
        },
        timers: {
          PAYMENT_WINDOW_PASSED: {
            at: "expiresAt",
            description: "4 minutes after the attempt to pay began.",
          },
        },
      },
      reserved: {
        description:
          "Legacy: booked before Swish payments; its places held while Sofie invoices it by hand.",
        on: {
          ADMIN_CANCELLED: {
            ...cancelled,
            description:
              "An admin cancelled it (bookings.cancel): its places are free again, and its emails still being tried stop.",
            sends: [
              { event: "BOOKING_CANCELLED", machine: "bookingEmail", onRefused: "ignore" },
              toldTheNotice,
            ],
          },
          ADMIN_MARKED_PAID: [
            {
              creates: { event: "RECEIPT_REQUESTED", machine: "bookingEmail" },
              description:
                "An admin marked it paid (bookings.markPaid): the receipt is issued and emailed.",
              effect: "markPaidWithEmail",
              guard: "withEmail",
              sends: [toldTheNotice],
              to: "paid",
            },
            {
              description:
                "An admin marked it paid (bookings.markPaid), and it has no email: the booking's page shows the receipt.",
              effect: "paid",
              sends: [toldTheNotice],
              to: "paid",
            },
          ],
          PARTICIPANT_GAVE_EMAIL: {
            creates: { event: "CONFIRMATION_REQUESTED", machine: "bookingEmail" },
            description:
              "The participant gave another address on the booking's page: a new confirmation goes there, and the one before is replaced.",
            effect: "sendConfirmation",
            sends: [{ event: "REPLACED", machine: "bookingEmail", onRefused: "ignore" }],
          },
        },
      },
      start: {
        on: {
          PARTICIPANT_BOOKED: {
            description:
              "bookings.start checked the request, the rate limits and the places left: they are held while it is paid, and the Swish request is sent.",
            effect: "book",
            job: "requestPayment",
            to: "requestingPayment",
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
      awaitPayment: async (_ctx, { event, state }) => ({
        expiresAt: state.expiresAt,
        instructionId: state.instructionId,
        kind: "awaitingPayment",
        payeeAlias: state.payeeAlias,
        requestedAt: Date.now(),
        since: state.since,
        token: event.token,
      }),
      book: async (_ctx, { event }) => {
        const now = Date.now();
        return {
          expiresAt: now + PAYMENT_WINDOW_MS,
          instructionId: event.instructionId,
          kind: "requestingPayment",
          payeeAlias: event.payeeAlias,
          since: now,
        };
      },
      cancel: async () => ({ at: Date.now(), kind: "cancelled" }),
      decline: async (_ctx, { state }) => ({
        at: Date.now(),
        failure: { kind: "declined" },
        instructionId: state.instructionId,
        kind: "paymentFailed",
        payeeAlias: state.payeeAlias,
      }),
      expire: async (_ctx, { state }) => ({
        at: Date.now(),
        instructionId: state.instructionId,
        kind: "expired",
        payeeAlias: state.payeeAlias,
      }),
      fail: async (_ctx, { event, state }) => ({
        at: Date.now(),
        failure: { code: event.code, kind: "error" },
        instructionId: state.instructionId,
        kind: "paymentFailed",
        payeeAlias: state.payeeAlias,
      }),
      markPaidWithEmail: async (_ctx, { create, event, id, row }) => {
        if (row.participant.contact.kind === "email") {
          await create(
            bookingEmail,
            { bookingId: id, kind: "receipt", to: row.participant.contact.email },
            { type: "RECEIPT_REQUESTED" },
          );
        }
        return { at: Date.now(), kind: "paid", receipt: event.receipt };
      },
      noteEmail: async (_ctx, { state }) => state,
      paid: async (_ctx, { event }) => ({ at: Date.now(), kind: "paid", receipt: event.receipt }),
      paidWithEmail: async (_ctx, { create, event, id, row }) => {
        if (row.participant.contact.kind === "email") {
          await create(
            bookingEmail,
            { bookingId: id, kind: "confirmation", to: row.participant.contact.email },
            { type: "CONFIRMATION_REQUESTED" },
          );
        }
        return { at: Date.now(), kind: "paid", receipt: event.receipt };
      },
      refuse: async (_ctx, { event, state }) => ({
        at: Date.now(),
        failure: { code: event.code, kind: "error" },
        instructionId: state.instructionId,
        kind: "paymentFailed",
        payeeAlias: state.payeeAlias,
      }),
      requestAgain: async (_ctx, { event }) => {
        const now = Date.now();
        return {
          expiresAt: now + PAYMENT_WINDOW_MS,
          instructionId: event.instructionId,
          kind: "requestingPayment",
          payeeAlias: event.payeeAlias,
          since: now,
        };
      },
      sendConfirmation: async (_ctx, { create, event, id, state }) => {
        await create(
          bookingEmail,
          { bookingId: id, kind: "confirmation", to: event.to },
          { type: "CONFIRMATION_REQUESTED" },
        );
        return state;
      },
    },
    guards: {
      forThisRequest: (_ctx, { event, state }) =>
        "instructionId" in state && state.instructionId === event.instructionId,
      forThisRequestWithEmail: (_ctx, { event, row, state }) =>
        "instructionId" in state && state.instructionId === event.instructionId && hasEmail(row),
      withEmail: (_ctx, { row }) => hasEmail(row),
    },
    jobs: {
      // The Swish request, sent by an action (`swish.requestPayment`): it needs the network.
      requestPayment: async (ctx, { event, id }) => {
        await ctx.scheduler.runAfter(0, internal.swish.requestPayment, {
          bookingId: id,
          instructionId: event.instructionId,
        });
      },
      // Swish's answer read back now and then, should its callback never come (`swish.checkPayment`).
      scheduleChecks: async (ctx, { event, id }) => {
        for (const afterMs of PAYMENT_CHECKS_AFTER_MS) {
          await ctx.scheduler.runAfter(afterMs, internal.swish.checkPayment, {
            bookingId: id,
            instructionId: event.instructionId,
          });
        }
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
      "adminNotice.PAYMENT_CONFIRMED": ({ id }) => id,
    },
  },
);

export const adminNotice = defineMachine(
  schema,
  {
    callers: { participant: "Only the booking form can do that." },
    description:
      "Whether the admins have heard of a booking: once it is paid, when its confirmation settles or 15 minutes later, whichever comes first (at once without an email).",
    events: {
      booking: { HANDLED_BY_ADMIN: {}, PAYMENT_CONFIRMED: {} },
      bookingEmail: { CONFIRMATION_SETTLED: {} },
      // The booking's start, whose payload it shares (one `create` starts both).
      participant: { PARTICIPANT_BOOKED: { instructionId: v.string(), payeeAlias: v.string() } },
    },
    field: "adminNoticeState",
    guards: { hasEmail: "It has no email, so no confirmation to wait for." },
    name: "adminNotice",
    states: {
      awaitingPayment: {
        description: "Not paid yet: the admins hear of it once it is.",
        on: {
          HANDLED_BY_ADMIN: {
            description: "An admin cancelled it first: no notice needed.",
            effect: "skip",
            to: "skipped",
          },
          PAYMENT_CONFIRMED: [
            {
              description:
                "Paid, with an email: the admins hear of it once its confirmation settles, or in 15 minutes.",
              effect: "await",
              guard: "hasEmail",
              to: "pending",
            },
            {
              description:
                "Paid, without an email: no confirmation to wait for, so the admins hear of it now.",
              effect: "send",
              job: "notifyAdmins",
              to: "sent",
            },
          ],
        },
      },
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
            description: "An admin marked it paid or cancelled it first: no notice needed.",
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
            description: "15 minutes after it was paid (or, legacy, booked).",
          },
        },
      },
      sent: { description: "The admins' notification went. Final: never a second." },
      skipped: { description: "An admin acted on it before the notice was due. Final." },
      start: {
        on: {
          PARTICIPANT_BOOKED: {
            description: "Booked: the admins are to hear of it once it is paid.",
            effect: "awaitPayment",
            to: "awaitingPayment",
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
      awaitPayment: async () => ({ kind: "awaitingPayment" }),
      send: async () => ({ at: Date.now(), kind: "sent" }),
      skip: async () => ({ at: Date.now(), kind: "skipped" }),
    },
    guards: { hasEmail: (_ctx, { row }) => hasEmail(row) },
    jobs: {
      // A nested mutation: who the admins are is Better Auth's, which only a function can ask.
      notifyAdmins: async (ctx, { id }) => {
        await ctx.runMutation(internal.emailDeliveries.notifyAdmins, { bookingId: id });
      },
    },
  },
);
