/**
 * Paying a booking with Swish (Swish Handel's Commerce API, the m-commerce
 * flow): sending its payment request, reading it back, and handing what
 * Swish says to the booking machine (`bookingMachine.ts`). The backend
 * README's Swish section has the whole flow.
 *
 * - **Request** (`requestPayment`, the machine's `requestPayment` job): a
 *   `PUT` of the request, the amount always the booking's (from the course
 *   price), its reference the booking's, to the Swish number in the
 *   booking's state. Swish answers a token the booking's page opens the
 *   Swish app with (`SWISH_REQUEST_CREATED`), or refuses
 *   (`SWISH_REQUEST_REFUSED`).
 * - **Never trust the callback**: Swish's `POST /swish/callback` only names
 *   a request (`onCallback`), which `checkPayment` reads back from Swish
 *   over mutual TLS and reconciles against what was sent
 *   (`reconcileDecision`: id, payee, amount, currency, reference). An answer
 *   that doesn't match is an error, never a payment.
 * - **Missed callbacks**: `checkPayment` also runs after 5 s, 20 s, 1 min and
 *   3 min 10 s (the machine's `scheduleChecks` job), and the booking's
 *   `PAYMENT_WINDOW_PASSED` timer expires it after 4 minutes.
 * - **Paid once**: `applyDecision` issues the receipt (the next number of the
 *   year's series, `bookings.issueBookingReceipt`) and marks the booking
 *   paid in one transaction, and only for a booking whose state still holds
 *   that request, so a repeated PAID changes nothing.
 *
 * `SWISH_API_URL=fake` (local backends, tests) answers from
 * `createFakeSwishClient` instead: every request paid three seconds on.
 */
import { v } from "convex/values";
import {
  swishCallbackUrl,
  buildPaymentRequestBody,
  parseCreateResponse,
  parseRetrieveResponse,
} from "../src/swish/paymentRequest";
import type {
  SentPaymentRequest,
  SwishCreateResult,
  SwishRetrieveResult,
} from "../src/swish/paymentRequest";
import { createFakeSwishClient, swishConfigFromEnv } from "../src/swish/client";
import type { SwishClient } from "../src/swish/client";
import { reconcileDecision } from "../src/swish/reconcile";
import type { ReconcileDecision } from "../src/swish/reconcile";
import { stockholmDate } from "../src/timeZone";
import type { StoredReceipt } from "../src/receipts";
import { internal } from "./_generated/api";
import type { ActionCtx } from "./_generated/server";
import { env, internalAction, internalQuery } from "./_generated/server";
import { booking as bookingMachine } from "./bookingMachine";
import { internalMutation } from "./machines";

/**
 * The Swish this deployment talks to: the fake, or the real one through
 * `swishNode.call` (Node, for its client certificate).
 */
function swishClient(ctx: ActionCtx): SwishClient {
  if (swishConfigFromEnv(env).kind === "fake") {
    return createFakeSwishClient(Date.now);
  }
  return {
    create: async (request) =>
      parseCreateResponse(
        await ctx.runAction(internal.swishNode.call, {
          body: JSON.stringify(request.body),
          instructionId: request.instructionId,
        }),
      ),
    retrieve: async (request) =>
      parseRetrieveResponse(
        await ctx.runAction(internal.swishNode.call, {
          body: null,
          instructionId: request.instructionId,
        }),
      ),
  };
}

/**
 * A booking's payment request, as Swish is to be asked about it: `null` once
 * its state no longer holds `instructionId` (paid, cancelled, or a newer
 * request). `request` says where it is: still being sent (`sending`), taken
 * by Swish (`taken`, since `requestedAt`), or given up on our side
 * (`ended`, at `at`: declined, refused or run out, which a late answer may
 * still find paid).
 */
export const requestContext = internalQuery({
  args: { bookingId: v.id("bookings"), instructionId: v.string() },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    const state = booking?.state;
    if (!booking || !course || !state || !("instructionId" in state)) {
      return null;
    }
    if (state.instructionId !== args.instructionId) {
      return null;
    }
    return {
      amountSek: booking.amountSek,
      courseTitle: course.title.sv,
      payeeAlias: state.payeeAlias,
      reference: booking.reference,
      request:
        state.kind === "requestingPayment"
          ? { kind: "sending" as const }
          : state.kind === "awaitingPayment"
            ? { kind: "taken" as const, requestedAt: state.requestedAt }
            : { at: state.at, kind: "ended" as const },
    };
  },
  returns: v.union(
    v.object({
      amountSek: v.number(),
      courseTitle: v.string(),
      payeeAlias: v.string(),
      reference: v.string(),
      request: v.union(
        v.object({ kind: v.literal("sending") }),
        // When Swish took it: the fake pays from then.
        v.object({ kind: v.literal("taken"), requestedAt: v.number() }),
        v.object({ at: v.number(), kind: v.literal("ended") }),
      ),
    }),
    v.null(),
  ),
});

type RequestContext = {
  readonly amountSek: number;
  readonly courseTitle: string;
  readonly payeeAlias: string;
  readonly reference: string;
};

/** The request for a booking, built the same way every time. */
function sentRequest(
  context: RequestContext,
  opts: { instructionId: string; requestedAt: number },
): SentPaymentRequest {
  return {
    body: buildPaymentRequestBody({
      amountSek: context.amountSek,
      callbackUrl: swishCallbackUrl(env.CONVEX_SITE_URL),
      courseTitle: context.courseTitle,
      payeeAlias: context.payeeAlias,
      reference: context.reference,
    }),
    instructionId: opts.instructionId,
    requestedAt: opts.requestedAt,
  };
}

/**
 * Sends a booking's Swish payment request (`PUT`), and hands Swish's answer
 * to the booking: `SWISH_REQUEST_CREATED` with its token, or
 * `SWISH_REQUEST_REFUSED` with Swish's error code (`UNREACHABLE` when
 * Swish couldn't be reached). Does nothing unless the booking is still
 * sending that request.
 */
export const requestPayment = internalAction({
  args: { bookingId: v.id("bookings"), instructionId: v.string() },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.swish.requestContext, args);
    if (context?.request.kind !== "sending") {
      return null;
    }
    const request = sentRequest(context, {
      instructionId: args.instructionId,
      requestedAt: Date.now(),
    });
    let result: SwishCreateResult;
    try {
      result = await swishClient(ctx).create(request);
    } catch (error) {
      result = {
        errors: [{ errorCode: "UNREACHABLE", errorMessage: String(error) }],
        kind: "rejected",
      };
    }
    if (result.kind === "created") {
      await ctx.runMutation(internal.swish.recordRequestCreated, { ...args, token: result.token });
      return null;
    }
    // Swish's error codes and messages carry no personal data (they name fields and rules).
    console.error("swish.request_refused", { errors: result.errors, reference: context.reference });
    await ctx.runMutation(internal.swish.recordRequestRefused, {
      ...args,
      code: result.errors[0]?.errorCode ?? "UNKNOWN",
    });
    return null;
  },
  returns: v.null(),
});

/** Swish took the request: the booking awaits its payment (refused, and changes nothing, once it doesn't hold it). */
export const recordRequestCreated = internalMutation({
  args: { bookingId: v.id("bookings"), instructionId: v.string(), token: v.string() },
  handler: async (ctx, args) => {
    const result = await bookingMachine.trySend(ctx, args.bookingId, {
      instructionId: args.instructionId,
      token: args.token,
      type: "SWISH_REQUEST_CREATED",
    });
    if (result.status === "rejected") {
      console.warn("swish.request_created_late", { code: result.code });
    }
    return null;
  },
  returns: v.null(),
});

/** Swish refused the request: the booking's places are free, and the participant may try again. */
export const recordRequestRefused = internalMutation({
  args: { bookingId: v.id("bookings"), code: v.string(), instructionId: v.string() },
  handler: async (ctx, args) => {
    await bookingMachine.trySend(ctx, args.bookingId, {
      code: args.code,
      instructionId: args.instructionId,
      type: "SWISH_REQUEST_REFUSED",
    });
    return null;
  },
  returns: v.null(),
});

/** What `reconcileDecision` decided, as `applyDecision` takes it: never the payer's number. */
const decisionValidator = v.union(
  v.object({ kind: v.literal("pending") }),
  v.object({
    datePaid: v.union(v.string(), v.null()),
    kind: v.literal("paid"),
    paymentReference: v.string(),
  }),
  v.object({ kind: v.literal("declined") }),
  v.object({ kind: v.literal("expired") }),
  v.object({ code: v.string(), kind: v.literal("error") }),
);

/**
 * Reads a booking's payment request back from Swish (`GET`) and applies
 * what it says (`reconcileDecision`, then `applyDecision`). Scheduled after
 * Swish took the request and after each callback, also for a request
 * already given up on (a late PAID still confirms the booking). Does
 * nothing once the booking's state no longer holds the request, or before
 * Swish took it; a failed read is logged and left to the next check.
 */
export const checkPayment = internalAction({
  args: { bookingId: v.id("bookings"), instructionId: v.string() },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.swish.requestContext, args);
    if (!context || context.request.kind === "sending") {
      return null;
    }
    const request = sentRequest(context, {
      instructionId: args.instructionId,
      requestedAt:
        context.request.kind === "taken" ? context.request.requestedAt : context.request.at,
    });
    let result: SwishRetrieveResult;
    try {
      result = await swishClient(ctx).retrieve(request);
    } catch (error) {
      result = { kind: "failed", reason: String(error) };
    }
    if (result.kind !== "found") {
      console.warn("swish.check_failed", { reference: context.reference, result: result.kind });
      return null;
    }
    const decision: ReconcileDecision = reconcileDecision(
      {
        amountSek: context.amountSek,
        instructionId: args.instructionId,
        payeeAlias: context.payeeAlias,
        reference: context.reference,
      },
      result.request,
    );
    if (decision.kind !== "pending") {
      await ctx.runMutation(internal.swish.applyDecision, { ...args, decision });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Hands Swish's answer about a request to its booking, in one transaction.
 * Paid: the receipt is issued (`method: "swish"`, with Swish's reference,
 * dated the day Swish says it was paid, in Stockholm) and the booking marked
 * paid (`SWISH_REPORTED_PAID`), only while its state holds that request and
 * isn't paid, so a repeated PAID issues nothing. Also from `paymentFailed`
 * or `expired`: the money moved all the same. Declined, expired or an
 * error: the matching event, which a booking no longer awaiting it refuses.
 */
export const applyDecision = internalMutation({
  args: { bookingId: v.id("bookings"), decision: decisionValidator, instructionId: v.string() },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return null;
    }
    const state = booking.state;
    const decision = args.decision;
    const holdsRequest = "instructionId" in state && state.instructionId === args.instructionId;
    switch (decision.kind) {
      case "paid": {
        if (!holdsRequest) {
          if (state.kind === "cancelled") {
            // Money moved for a booking Sofie cancelled: she pays it back by hand.
            console.error("swish.paid_after_cancel", { reference: booking.reference });
          }
          return null;
        }
        if (state.kind === "expired" || state.kind === "paymentFailed") {
          // Its places were given back meanwhile; it holds them again, even if that is one too many.
          console.warn("swish.paid_late", { from: state.kind, reference: booking.reference });
        }
        const now = Date.now();
        const paidAt = decision.datePaid === null ? Number.NaN : Date.parse(decision.datePaid);
        // A nested mutation: the receipt counter is written with Convex's own ctx, as `markPaid`'s is.
        const receipt: StoredReceipt = await ctx.runMutation(
          internal.bookings.issueBookingReceipt,
          {
            bookingId: booking._id,
            issuedAt: now,
            payment: {
              method: "swish",
              paidOn: stockholmDate(Number.isNaN(paidAt) ? now : paidAt),
              paymentReference: decision.paymentReference,
            },
          },
        );
        await bookingMachine.send(ctx, booking._id, {
          instructionId: args.instructionId,
          receipt,
          type: "SWISH_REPORTED_PAID",
        });
        await ctx.db.patch("bookings", booking._id, { updatedAt: now });
        console.log("booking.paid", {
          receiptNumber: receipt.number,
          reference: booking.reference,
        });
        return null;
      }
      case "declined": {
        await bookingMachine.trySend(ctx, booking._id, {
          instructionId: args.instructionId,
          type: "SWISH_REPORTED_DECLINED",
        });
        return null;
      }
      case "expired": {
        await bookingMachine.trySend(ctx, booking._id, {
          instructionId: args.instructionId,
          type: "SWISH_REPORTED_EXPIRED",
        });
        return null;
      }
      case "error": {
        // A mismatch (`MISMATCH_*`) is never a payment; logged as an error, as it may be an attack or our bug.
        const log = decision.code.startsWith("MISMATCH_") ? console.error : console.warn;
        log("swish.payment_error", { code: decision.code, reference: booking.reference });
        await bookingMachine.trySend(ctx, booking._id, {
          code: decision.code,
          instructionId: args.instructionId,
          type: "SWISH_REPORTED_ERROR",
        });
        return null;
      }
      case "pending": {
        return null;
      }
      default: {
        const _exhaustive: never = decision;
        return _exhaustive;
      }
    }
  },
  returns: v.null(),
});

/**
 * Swish's callback named `instructionId`: the booking whose state holds
 * that request has it read back from Swish at once (`checkPayment`). The
 * body itself is never trusted. Nothing for a request no booking holds.
 */
export const onCallback = internalMutation({
  args: { instructionId: v.string() },
  handler: async (ctx, args) => {
    const booking = await ctx.db
      .query("bookings")
      .withIndex("by_state_instructionId", (q) => q.eq("state.instructionId", args.instructionId))
      .first();
    if (!booking) {
      console.warn("swish.callback_unknown");
      return null;
    }
    await ctx.scheduler.runAfter(0, internal.swish.checkPayment, {
      bookingId: booking._id,
      instructionId: args.instructionId,
    });
    return null;
  },
  returns: v.null(),
});
