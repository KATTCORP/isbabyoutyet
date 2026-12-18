/**
 * Bookings: the public `start` and `byToken`, the admin reads (`listForCourse`, `listAll`,
 * `personalData`, `counts`) and writes (`markPaid`, `cancel`), and the
 * internal steps the emails (`bookingEmail.ts`) run. Nothing is paid online, and nothing public reads
 * a booking back. The backend README's Bookings section describes the flow.
 */
import type { FunctionReturnType } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Infer, PropertyValidators } from "convex/values";
import { hashAccessToken, isAccessToken, newAccessToken } from "../src/accessToken";
import {
  bookingDetailsFromStored,
  BOOKING_REFERENCE_LENGTH,
  bookingReferenceFromBytes,
  participantNamePartsFromStored,
} from "../src/bookings";
import type { BookingConfirmation, BookingView, PaymentMethod } from "../src/bookings";
import { BOOKING_PROBLEMS, checkBooking } from "../src/bookingRules";
import type {
  BookingProblem,
  BookingRejected,
  BookingRejection,
  BookingStartResult,
} from "../src/bookingRules";
import { bookedSessions } from "../src/calendarLinks";
import { isIsoDate } from "../src/courseRules";
import { EMAIL_PROBLEM_STATUSES, isEmailProblem } from "../src/emailDeliveries";
import { paymentInstructions } from "../src/payment";
import { buildReceipt, formatReceiptNumber, receiptYear } from "../src/receipts";
import type { StoredReceipt } from "../src/receipts";
import type { StoredSeller } from "../src/seller";
import { stockholmDate } from "../src/timeZone";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import type { ActionCtx, MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { adminNotificationEmails } from "./admins";
import { sendConfirmation } from "./bookingEmail";
import type { SentConfirmation } from "./bookingEmail";
import { EmailRefusedError } from "./emailSender";
import {
  bookingEmailKindValidator,
  bookingEmailStatusValidator,
  bookingEmailStatuses,
  emailDeliveryProblemStatusValidator,
} from "./emailDeliveries";
import {
  NOTIFY_ADMINS_WITHIN_MS,
  bookingDetailsValidator,
  bookingStatusValidator,
  participantInputValidator,
  paymentMethodValidator,
  postalAddressValidator,
  receiptValidator,
  sellerPaymentValidator,
} from "./bookingValidators";
import type { AdminNoticeState, BookingState } from "./bookingValidators";
import {
  MAX_COURSE_BOOKINGS,
  sessionsWithSpotsLeft,
  spotHoldingBookings,
  spotsPerSession,
  spotsTakenBySession,
  takenBySession,
} from "./courseSpots";
import {
  courseKindValidator,
  courseSessionValidator,
  courseVenueValidator,
  localizedValidator,
  weekdayValidator,
} from "./courseValidators";
import { getLiveCourse, listLiveCourses } from "./courses";
import { supportedLocaleValidator } from "./i18n";
import { openWithDeploymentKey, sealWithDeploymentKey } from "./personalData";
import { getSellerPayment, getStoredSeller } from "./settings";

/** Bookings one email address may make per {@link EMAIL_WINDOW_MS}, whatever became of them. */
const MAX_BOOKINGS_PER_EMAIL = 3;
const EMAIL_WINDOW_MS = 10 * 60_000;

/** Bookings the whole site may take per minute before answering `BUSY`. */
const MAX_BOOKINGS_PER_MINUTE = 30;

/**
 * What `bookings.markPaid` and `bookings.cancel` throw, as `ConvexError`
 * data, when they can't do what was asked.
 *
 * - `BOOKING_NOT_FOUND`: no booking has that id.
 * - `BOOKING_CANCELLED` (`markPaid`): a cancelled booking can't be paid.
 * - `BOOKING_PAID` (`cancel`): a paid booking can't be cancelled; there are
 *   no refunds or credit receipts yet.
 * - `PAID_ON_INVALID` (`markPaid`): `paidOn` isn't a real `YYYY-MM-DD` date,
 *   or it is after today in Stockholm.
 * - `SELLER_MISSING` (`markPaid`): no seller details are saved, so no
 *   receipt can be issued; save them with `settings.saveSeller` first.
 */
export type BookingAdminError = {
  code:
    | "BOOKING_CANCELLED"
    | "BOOKING_NOT_FOUND"
    | "BOOKING_PAID"
    | "PAID_ON_INVALID"
    | "SELLER_MISSING";
};

/** `start`'s answer for a request it didn't book (`BookingRejection`): returned, never thrown. */
function rejected(rejection: Omit<BookingRejection, "code">) {
  const result: BookingRejected = {
    outcome: "rejected",
    rejection: { code: "BOOKING_REJECTED", ...rejection },
  };
  return result;
}

function throwAdminError(code: BookingAdminError["code"]): never {
  const data: BookingAdminError = { code };
  throw new ConvexError(data);
}

async function uniqueReference(ctx: Pick<QueryCtx, "db">) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = bookingReferenceFromBytes(
      crypto.getRandomValues(new Uint8Array(BOOKING_REFERENCE_LENGTH)),
    );
    const taken = await ctx.db
      .query("bookings")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .first();
    if (!taken) {
      return reference;
    }
  }
  throw new Error("Could not find a free booking reference");
}

async function rateLimitProblems(ctx: Pick<QueryCtx, "db">, email: string) {
  const now = Date.now();
  const problems: Array<BookingProblem> = [];
  const recent = await ctx.db
    .query("bookings")
    .withIndex("by_participant_email_and_createdAt", (q) =>
      q.eq("participant.email", email).gte("createdAt", now - EMAIL_WINDOW_MS),
    )
    .take(MAX_BOOKINGS_PER_EMAIL);
  if (recent.length >= MAX_BOOKINGS_PER_EMAIL) {
    problems.push("TOO_MANY_ATTEMPTS");
  }
  const lastMinute = await ctx.db
    .query("bookings")
    .withIndex("by_creation_time", (q) => q.gte("_creationTime", now - 60_000))
    .take(MAX_BOOKINGS_PER_MINUTE);
  if (lastMinute.length >= MAX_BOOKINGS_PER_MINUTE) {
    problems.push("BUSY");
  }
  return problems;
}

/** The chosen session days with no place left on them. */
async function fullSessionIds(
  ctx: Pick<QueryCtx, "db">,
  opts: { course: Doc<"courses">; sessionIds: ReadonlyArray<string> },
) {
  const limit = spotsPerSession(opts.course);
  if (limit === null) {
    return [];
  }
  const taken = await spotsTakenBySession(ctx, opts.course);
  return opts.sessionIds.filter((id) => (taken.get(id) ?? 0) >= limit);
}

/** `BookingConfirmation` (`src/bookings.ts`): what `start` answers. */
const bookingConfirmationValidator = v.object({
  accessToken: v.string(),
  amountSek: v.number(),
  course: v.object({
    id: v.string(),
    kind: courseKindValidator,
    slug: v.string(),
    startDate: v.string(),
    title: localizedValidator,
    venue: courseVenueValidator,
    weeks: v.number(),
  }),
  participant: v.object({ email: v.string(), name: v.string() }),
  reference: v.string(),
  sessions: v.array(courseSessionValidator),
  sessionsPerWeek: v.number(),
  status: v.literal("booked"),
});

/** `BookingRejection` (`src/bookingRules.ts`): why `start` didn't book. */
const bookingRejectedValidator = v.object({
  outcome: v.literal("rejected"),
  rejection: v.object({
    code: v.literal("BOOKING_REJECTED"),
    fullSessionIds: v.array(v.string()),
    problems: v.array(v.union(...BOOKING_PROBLEMS.map((problem) => v.literal(problem)))),
  }),
});

/** What `bookings.start` takes. */
const startArgsValidator = {
  /**
   * "Jag ansvarar själv för att lyssna på min kropp…": the box the form
   * requires before it books. Like `acceptedTerms`, only required, never
   * stored: every booking has accepted it.
   */
  acceptedResponsibility: v.literal(true),
  acceptedTerms: v.literal(true),
  courseId: v.string(),
  details: bookingDetailsValidator,
  locale: supportedLocaleValidator,
  participant: participantInputValidator,
  sessionIds: v.array(v.string()),
} satisfies PropertyValidators;

/**
 * How long a booking may wait for its confirmation to be accepted before
 * `dropUnconfirmed` removes it: only reached when `start` died between
 * saving the booking and hearing from Resend.
 */
export const CONFIRMATION_DEADLINE_MS = 10 * 60_000;

/**
 * How sending the confirmation went, instead of throwing: sent, or why
 * not, and whether it was the participant's address Resend wouldn't take
 * (`undeliverable`) rather than a failure of ours.
 */
type ConfirmationOutcome =
  | SentConfirmation
  | { readonly error: string; readonly undeliverable: boolean };

async function confirmationOutcome(
  ctx: ActionCtx,
  bookingId: Id<"bookings">,
): Promise<ConfirmationOutcome> {
  try {
    return await sendConfirmation(ctx, bookingId);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      undeliverable: error instanceof EmailRefusedError && error.recipientRefused,
    };
  }
}

/**
 * Books a place, and answers only once the participant's confirmation is
 * on its way. An action, because it waits for Resend:
 *
 * 1. `insertBooking` checks the request against the course (`checkBooking`),
 *    the rate limits and the places left on each chosen session day, and
 *    saves the booking as `booked` (the personnummer sealed), all in one
 *    transaction, so two people can't take the last place. Its places are
 *    held from here on.
 * 2. The confirmation is sent (`sendConfirmation`) and this waits for
 *    Resend to accept it (a local backend logs it). Resend's id is kept
 *    (`confirmationAccepted`), and the admins' notifications are scheduled.
 * 3. If it can't be sent, the booking is removed again (`dropUnconfirmed`),
 *    which frees its places. When Resend wouldn't take the participant's
 *    address, that is a typo, not an incident: it is logged as a warning
 *    (`booking.confirmation_undeliverable`) and answered as
 *    `EMAIL_UNDELIVERABLE`, which the form shows on the email field.
 *    Anything else is ours to fix: it is logged (`booking.confirmation_failed`),
 *    `reportUnsentConfirmation` is scheduled to fail with Resend's reason
 *    (so it reaches Sentry), and it is answered as `CONFIRMATION_NOT_SENT`:
 *    the form says to try again or write to Sofie.
 *
 * Nothing is paid here: the invoice comes from Sofie. Answers
 * `BookingStartResult`: the confirmation the browser shows
 * (`BookingConfirmation`), once (nothing public reads a booking
 * afterwards), or why there is none (`BookingRejection`). A rejection is
 * returned, never thrown: Convex reports every function that throws, a
 * `ConvexError` too, to Sentry, and a person's mistake isn't an error.
 */
export const start = action({
  args: startArgsValidator,
  handler: async (ctx, args): Promise<BookingStartResult> => {
    const inserted: FunctionReturnType<typeof internal.bookings.insertBooking> =
      await ctx.runMutation(internal.bookings.insertBooking, args);
    if (inserted.outcome === "rejected") {
      return inserted;
    }
    const bookingId = inserted.bookingId;
    const reference = inserted.booking.reference;
    const confirmation = await confirmationOutcome(ctx, bookingId);
    if ("error" in confirmation) {
      const reason = confirmation.error;
      if (confirmation.undeliverable) {
        console.warn("booking.confirmation_undeliverable", { reason, reference });
      } else {
        console.error("booking.confirmation_failed", { reason, reference });
        await ctx.scheduler.runAfter(0, internal.bookings.reportUnsentConfirmation, {
          reason,
          reference,
        });
      }
      await ctx.runMutation(internal.bookings.dropUnconfirmed, { bookingId });
      return rejected({
        fullSessionIds: [],
        problems: [confirmation.undeliverable ? "EMAIL_UNDELIVERABLE" : "CONFIRMATION_NOT_SENT"],
      });
    }
    await ctx.runMutation(internal.bookings.confirmationAccepted, {
      bookingId,
      resendId: confirmation.sent.resendId,
      status: confirmation.sent.via === "log" ? "logged" : "accepted",
      to: confirmation.to,
    });
    return { booking: inserted.booking, outcome: "booked" };
  },
  returns: v.union(
    v.object({ booking: bookingConfirmationValidator, outcome: v.literal("booked") }),
    bookingRejectedValidator,
  ),
});

/**
 * Scheduled by `start` when a confirmation couldn't be sent for a reason of
 * ours (the domain not verified, a rate limit or quota, Resend down, no
 * `RESEND_API_KEY`, a booking link that can't be made). It only fails, with
 * the booking's reference and the reason in its message: Convex reports a
 * failed function to Sentry, so the incident arrives there saying why,
 * while the person who booked gets `CONFIRMATION_NOT_SENT` as an answer.
 * The reason never holds an address (`EmailRefusedError` cuts them out),
 * a token or a personnummer.
 */
export const reportUnsentConfirmation = internalMutation({
  args: { reason: v.string(), reference: v.string() },
  handler: async (_ctx, args) => {
    throw new Error(`Confirmation not sent for booking ${args.reference}: ${args.reason}`);
  },
  returns: v.null(),
});

/**
 * Step 1 of `start`: checks and saves the booking, and schedules
 * `dropUnconfirmed` for when its confirmation should long have been
 * accepted. Answers `BOOKING_REJECTED` for a request that can't be booked,
 * having written nothing.
 */
export const insertBooking = internalMutation({
  args: startArgsValidator,
  handler: async (ctx, args) => {
    const now = Date.now();
    const course = await getLiveCourse(ctx, args.courseId);
    const check = checkBooking({ course, request: args, today: stockholmDate(now) });
    if (!check.ok) {
      return rejected({ fullSessionIds: [], problems: [...check.problems] });
    }
    if (course === null) {
      return rejected({ fullSessionIds: [], problems: ["COURSE_NOT_FOUND"] });
    }
    const accepted = check.booking;
    const limited = await rateLimitProblems(ctx, accepted.participant.email);
    if (limited.length > 0) {
      return rejected({ fullSessionIds: [], problems: limited });
    }
    const full = await fullSessionIds(ctx, { course, sessionIds: accepted.sessionIds });
    if (full.length > 0) {
      return rejected({ fullSessionIds: full, problems: ["SESSION_FULL"] });
    }

    const reference = await uniqueReference(ctx);
    const accessToken = newAccessToken();
    const bookingId = await ctx.db.insert("bookings", {
      accessTokenEncrypted: await sealWithDeploymentKey(accessToken),
      accessTokenHash: await hashAccessToken(accessToken),
      adminNoticeState: { kind: "pending", notifyBy: now + NOTIFY_ADMINS_WITHIN_MS },
      amountSek: accepted.amountSek,
      courseId: course._id,
      createdAt: now,
      details: accepted.details,
      emails: { confirmationSentAt: null, receiptSentAt: null },
      locale: args.locale,
      participant: {
        address: accepted.participant.address,
        email: accepted.participant.email,
        firstName: accepted.participant.firstName,
        lastName: accepted.participant.lastName,
        name: accepted.participant.name,
        personalNumberEncrypted: await sealWithDeploymentKey(accepted.participant.personalNumber),
      },
      receipt: null,
      reference,
      sessionIds: [...accepted.sessionIds],
      sessionsPerWeek: accepted.sessionsPerWeek,
      state: { kind: "reserved", since: now },
      status: "booked",
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(CONFIRMATION_DEADLINE_MS, internal.bookings.dropUnconfirmed, {
      bookingId,
    });
    const confirmation: BookingConfirmation = {
      accessToken,
      amountSek: accepted.amountSek,
      course: {
        id: course._id,
        kind: course.kind,
        slug: course.slug,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      participant: { email: accepted.participant.email, name: accepted.participant.name },
      reference,
      sessions: accepted.sessionIds.flatMap(
        (id) => course.sessions.find((session) => session.id === id) ?? [],
      ),
      sessionsPerWeek: accepted.sessionsPerWeek,
      status: "booked",
    };
    return { booking: confirmation, bookingId, outcome: "booked" as const };
  },
  returns: v.union(
    v.object({
      booking: bookingConfirmationValidator,
      bookingId: v.id("bookings"),
      outcome: v.literal("booked"),
    }),
    bookingRejectedValidator,
  ),
});

/**
 * Step 2 of `start`: the confirmation was accepted (or logged). Marks it
 * sent, records its delivery and schedules the admins' notifications.
 */
export const confirmationAccepted = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    resendId: v.union(v.string(), v.null()),
    status: v.union(v.literal("accepted"), v.literal("logged")),
    to: v.string(),
  },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return null;
    }
    const now = Date.now();
    await ctx.db.patch("bookings", booking._id, {
      emails: { ...booking.emails, confirmationSentAt: booking.emails.confirmationSentAt ?? now },
      // The confirmation went, and the admins' notifications are scheduled just below.
      adminNoticeState:
        booking.adminNoticeState?.kind === "sent"
          ? booking.adminNoticeState
          : { at: now, kind: "sent" },
    });
    await ctx.db.insert("emailDeliveries", {
      bookingId: booking._id,
      dismissedAt: null,
      kind: "confirmation",
      problem: null,
      resendId: args.resendId,
      status: args.status,
      statusAt: now,
      to: args.to,
    });
    await ctx.scheduler.runAfter(0, internal.bookingEmail.sendAdminNotifications, {
      bookingId: booking._id,
    });
    return null;
  },
  returns: v.null(),
});

/**
 * Removes a booking whose confirmation was never accepted: `start` calls it
 * when the send failed, and `insertBooking` schedules it as a safety net for
 * a `start` that died midway. The participant was never told about such a
 * booking, so it is deleted (freeing its places and dropping their details)
 * rather than kept. Does nothing to a booking whose confirmation went out,
 * or that an admin already handled. Logged as a warning
 * (`booking.unconfirmed_dropped`): what made it necessary is reported where
 * it happened (a failed `start`, or `reportUnsentConfirmation`), and a
 * mistyped address isn't an error at all.
 */
export const dropUnconfirmed = internalMutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking || booking.emails.confirmationSentAt !== null || booking.status !== "booked") {
      return null;
    }
    const deliveries = await ctx.db
      .query("emailDeliveries")
      .withIndex("by_bookingId_and_kind", (q) => q.eq("bookingId", booking._id))
      .take(20);
    for (const delivery of deliveries) {
      await ctx.db.delete("emailDeliveries", delivery._id);
    }
    await ctx.db.delete("bookings", booking._id);
    console.warn("booking.unconfirmed_dropped", { reference: booking.reference });
    return null;
  },
  returns: v.null(),
});

/** `PaymentInstructions` (`src/payment.ts`). */
export const paymentInstructionsValidator = v.object({
  amountSek: v.number(),
  bankgiro: v.union(v.string(), v.null()),
  dueDate: v.string(),
  reference: v.string(),
  swish: v.union(v.string(), v.null()),
});

/** `BookingView` (`src/bookings.ts`): what `byToken` answers. */
const bookingViewValidator = bookingConfirmationValidator.omit("accessToken", "status").extend({
  paidOn: v.union(v.string(), v.null()),
  payment: v.union(paymentInstructionsValidator, v.null()),
  receiptNumber: v.union(v.string(), v.null()),
  status: bookingStatusValidator,
});

/**
 * The booking whose page `token` opens (`/booking/<token>`), as that page
 * shows it, live: what was booked and whether it is booked, paid (with the
 * receipt number and the day) or cancelled, and while it is booked how to
 * pay for it when Sofie has saved a bankgiro or Swish number. No sign-in:
 * the token is the key. It is hashed and looked up by the hash; `null` for anything that
 * isn't a booking's token. Never the personnummer or the address.
 */
export const byToken = query({
  args: { token: v.string() },
  handler: async (ctx, args): Promise<BookingView | null> => {
    if (!isAccessToken(args.token)) {
      return null;
    }
    const accessTokenHash = await hashAccessToken(args.token);
    const booking = await ctx.db
      .query("bookings")
      .withIndex("by_accessTokenHash", (q) => q.eq("accessTokenHash", accessTokenHash))
      .unique();
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    if (!booking || !course) {
      return null;
    }
    const payment =
      booking.status === "booked"
        ? paymentInstructions({
            amountSek: booking.amountSek,
            bookedOn: stockholmDate(booking.createdAt),
            payment: await getSellerPayment(ctx),
            reference: booking.reference,
          })
        : null;
    return {
      amountSek: booking.amountSek,
      course: {
        id: course._id,
        kind: course.kind,
        slug: course.slug,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      paidOn: booking.receipt?.payment.paidOn ?? null,
      participant: { email: booking.participant.email, name: booking.participant.name },
      payment,
      receiptNumber: booking.receipt?.number ?? null,
      reference: booking.reference,
      sessions: booking.sessionIds.flatMap(
        (id) => course.sessions.find((session) => session.id === id) ?? [],
      ),
      sessionsPerWeek: booking.sessionsPerWeek,
      status: booking.status,
    };
  },
  returns: v.union(bookingViewValidator, v.null()),
});

/**
 * `ParticipantNameParts` (`src/bookings.ts`): the name in two parts for the
 * CSV, `null` for a row booked before the form asked for them apart.
 */
const namePartsValidator = v.object({
  firstName: v.union(v.string(), v.null()),
  lastName: v.union(v.string(), v.null()),
});

/** A booking as admins see it in `listForCourse`. */
const adminBookingValidator = v.object({
  amountSek: v.number(),
  /**
   * Each email the booking sent (its confirmation, the admins'
   * notifications, its receipt) and where it stands, in the order sent.
   * Seeded demo bookings and bookings from before the table existed have
   * none.
   */
  emails: v.array(bookingEmailStatusValidator),
  /** When the confirmation email went out; `null` if it hasn't (or for seeded demo bookings). */
  confirmationEmailedAt: v.union(v.number(), v.null()),
  createdAt: v.number(),
  details: bookingDetailsValidator,
  id: v.id("bookings"),
  locale: supportedLocaleValidator,
  /** `YYYY-MM-DD`, the day the money arrived; `null` unless `paid`. */
  paidOn: v.union(v.string(), v.null()),
  participant: v.object({
    address: postalAddressValidator,
    email: v.string(),
    ...namePartsValidator.fields,
    /** The full name, "First Last". */
    name: v.string(),
    /** Twelve digits, `YYYYMMDDNNNN`; `null` if it can't be opened with this deployment's key. */
    personalNumber: v.union(v.string(), v.null()),
  }),
  /** `null` unless `paid`. */
  paymentMethod: v.union(paymentMethodValidator, v.null()),
  /** When the receipt email went out; `null` if it hasn't. */
  receiptEmailedAt: v.union(v.number(), v.null()),
  /** The receipt's number, e.g. `SBS-2027-0001`; `null` unless `paid`. */
  receiptNumber: v.union(v.string(), v.null()),
  reference: v.string(),
  sessionIds: v.array(v.string()),
  sessionsPerWeek: v.number(),
  status: bookingStatusValidator,
  updatedAt: v.number(),
});

/**
 * Admins: every booking of a course, any status, newest first, with the
 * personnummer opened and the address. `null` for anyone else, and `[]` for
 * an unknown course id.
 */
export const listForCourse = query({
  args: { courseId: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const courseId = ctx.db.normalizeId("courses", args.courseId);
    if (!courseId) {
      return [];
    }
    const stored = await ctx.db
      .query("bookings")
      .withIndex("by_courseId_and_status", (q) => q.eq("courseId", courseId))
      .take(MAX_COURSE_BOOKINGS);
    const bookings = stored.toSorted(
      (a, b) => b.createdAt - a.createdAt || b._creationTime - a._creationTime,
    );
    const personalNumbers = await openWithDeploymentKey(
      bookings.map((booking) => ({
        sealed: booking.participant.personalNumberEncrypted,
        what: `bookings.participant.personalNumber of ${booking.reference}`,
      })),
    );
    const emails = await Promise.all(
      bookings.map(async (booking) => await bookingEmailStatuses(ctx, booking._id)),
    );
    return bookings.map((booking, index): Infer<typeof adminBookingValidator> => ({
      amountSek: booking.amountSek,
      confirmationEmailedAt: booking.emails.confirmationSentAt,
      createdAt: booking.createdAt,
      details: bookingDetailsFromStored(booking.details),
      emails: emails[index] ?? [],
      id: booking._id,
      locale: booking.locale,
      paidOn: booking.receipt?.payment.paidOn ?? null,
      participant: {
        address: booking.participant.address,
        email: booking.participant.email,
        ...participantNamePartsFromStored(booking.participant),
        name: booking.participant.name,
        personalNumber: personalNumbers[index] ?? null,
      },
      paymentMethod: booking.receipt?.payment.method ?? null,
      receiptEmailedAt: booking.emails.receiptSentAt,
      receiptNumber: booking.receipt?.number ?? null,
      reference: booking.reference,
      sessionIds: booking.sessionIds,
      sessionsPerWeek: booking.sessionsPerWeek,
      status: booking.status,
      updatedAt: booking.updatedAt,
    }));
  },
  returns: v.union(v.array(adminBookingValidator), v.null()),
});

/** More bookings than Sofie will have for years; the lists across courses stop here. */
const MAX_LISTED_BOOKINGS = 1000;

/**
 * A booking in the lists across courses (`listAll`): who booked what, and
 * where the payment stands. Never the personnummer or the address.
 */
const bookingSummaryValidator = v.object({
  amountSek: v.number(),
  /** The course it is for, as it is now. A deleted course keeps its bookings. */
  course: v.object({
    deleted: v.boolean(),
    id: v.id("courses"),
    kind: courseKindValidator,
    startDate: v.string(),
    title: localizedValidator,
    weeks: v.number(),
  }),
  createdAt: v.number(),
  id: v.id("bookings"),
  /** `YYYY-MM-DD`; `null` unless `paid`. */
  paidOn: v.union(v.string(), v.null()),
  participant: v.object({
    email: v.string(),
    ...namePartsValidator.fields,
    /** The full name, "First Last". */
    name: v.string(),
  }),
  /** `null` unless `paid`. */
  paymentMethod: v.union(paymentMethodValidator, v.null()),
  /** `null` unless `paid`. */
  receiptNumber: v.union(v.string(), v.null()),
  reference: v.string(),
  /** The session days booked, in the order chosen; one the course no longer has is left out. */
  sessions: v.array(courseSessionValidator),
  status: bookingStatusValidator,
});

/**
 * Admins: every booking of every course, any status, newest first, each
 * with its course and the days booked: what the bookings and customers
 * pages and the overview list. It opens no personnummer and carries no
 * address (`personalData` answers those for an export). `null` for anyone
 * else.
 */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const stored = await ctx.db.query("bookings").order("desc").take(MAX_LISTED_BOOKINGS);
    const bookings = stored.toSorted(
      (a, b) => b.createdAt - a.createdAt || b._creationTime - a._creationTime,
    );
    const courseIds = [...new Set(bookings.map((booking) => booking.courseId))];
    const courses = await Promise.all(
      courseIds.map(async (courseId) => await ctx.db.get("courses", courseId)),
    );
    return bookings.flatMap((booking): Array<Infer<typeof bookingSummaryValidator>> => {
      const course = courses.find((candidate) => candidate?._id === booking.courseId);
      if (!course) {
        // Courses are only ever soft-deleted, so a booking's course row exists.
        return [];
      }
      return [
        {
          amountSek: booking.amountSek,
          course: {
            deleted: course.deletedAt !== null,
            id: course._id,
            kind: course.kind,
            startDate: course.startDate,
            title: course.title,
            weeks: course.weeks,
          },
          createdAt: booking.createdAt,
          id: booking._id,
          paidOn: booking.receipt?.payment.paidOn ?? null,
          participant: {
            email: booking.participant.email,
            ...participantNamePartsFromStored(booking.participant),
            name: booking.participant.name,
          },
          paymentMethod: booking.receipt?.payment.method ?? null,
          receiptNumber: booking.receipt?.number ?? null,
          reference: booking.reference,
          sessions: booking.sessionIds.flatMap(
            (id) => course.sessions.find((session) => session.id === id) ?? [],
          ),
          status: booking.status,
        },
      ];
    });
  },
  returns: v.union(v.array(bookingSummaryValidator), v.null()),
});

/**
 * Admins: the personnummer (opened) and the address of the bookings named,
 * for exporting a list that `listAll` answered without them. Ids of no
 * booking are left out. `null` for anyone else.
 */
export const personalData = query({
  args: { bookingIds: v.array(v.id("bookings")) },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const ids = [...new Set(args.bookingIds)].slice(0, MAX_LISTED_BOOKINGS);
    const found = await Promise.all(ids.map(async (id) => await ctx.db.get("bookings", id)));
    const bookings = found.flatMap((booking) => booking ?? []);
    const personalNumbers = await openWithDeploymentKey(
      bookings.map((booking) => ({
        sealed: booking.participant.personalNumberEncrypted,
        what: `bookings.participant.personalNumber of ${booking.reference}`,
      })),
    );
    return bookings.map((booking, index) => ({
      address: booking.participant.address,
      id: booking._id,
      personalNumber: personalNumbers[index] ?? null,
    }));
  },
  returns: v.union(
    v.array(
      v.object({
        address: postalAddressValidator,
        id: v.id("bookings"),
        /** Twelve digits; `null` if it can't be opened with this deployment's key. */
        personalNumber: v.union(v.string(), v.null()),
      }),
    ),
    v.null(),
  ),
});

/**
 * Admins: for every live course, how many bookings are `booked` (invoice
 * unpaid) and how many are `paid`, and the places left on each of its
 * session days (`null` for no limit), as `courses.listPublic` counts them
 * but for drafts too. `null` for anyone else.
 */
export const counts = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const courses = await listLiveCourses(ctx);
    return await Promise.all(
      courses.map(async (course) => {
        const held = await spotHoldingBookings(ctx, course._id);
        const sessions = sessionsWithSpotsLeft({ course, taken: takenBySession(held) });
        return {
          booked: held.filter((booking) => booking.status === "booked").length,
          courseId: course._id,
          paid: held.filter((booking) => booking.status === "paid").length,
          sessions: sessions.map((session) => ({ id: session.id, spotsLeft: session.spotsLeft })),
        };
      }),
    );
  },
  returns: v.union(
    v.array(
      v.object({
        booked: v.number(),
        courseId: v.id("courses"),
        paid: v.number(),
        sessions: v.array(v.object({ id: v.string(), spotsLeft: v.union(v.number(), v.null()) })),
      }),
    ),
    v.null(),
  ),
});

/** As many problems of each status as `emailProblems` lists. */
const MAX_LISTED_EMAIL_PROBLEMS = 50;

/** An email of a booking that didn't reach its reader, as the admin's overview lists it. */
const emailProblemValidator = v.object({
  bookingId: v.id("bookings"),
  course: v.object({ deleted: v.boolean(), id: v.id("courses"), title: localizedValidator }),
  id: v.id("emailDeliveries"),
  kind: bookingEmailKindValidator,
  participantName: v.string(),
  /** Resend's explanation, or the send's error. */
  problem: v.union(v.string(), v.null()),
  reference: v.string(),
  status: emailDeliveryProblemStatusValidator,
  statusAt: v.number(),
  to: v.string(),
});

/**
 * Admins: the bookings' emails that didn't arrive (bounced, marked as spam,
 * failed, suppressed, or refused when sent) and that nobody has marked as
 * handled, newest first: Sofie should reach those people another way.
 * `null` for anyone else.
 */
export const emailProblems = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const found = await Promise.all(
      EMAIL_PROBLEM_STATUSES.map(
        async (status) =>
          await ctx.db
            .query("emailDeliveries")
            .withIndex("by_status_and_dismissedAt", (q) =>
              q.eq("status", status).eq("dismissedAt", null),
            )
            .order("desc")
            .take(MAX_LISTED_EMAIL_PROBLEMS),
      ),
    );
    const deliveries = found.flat().toSorted((a, b) => b.statusAt - a.statusAt);
    const problems = await Promise.all(
      deliveries.map(async (delivery) => {
        const booking = await ctx.db.get("bookings", delivery.bookingId);
        const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
        if (!booking || !course || !isEmailProblem(delivery.status)) {
          return [];
        }
        const problem: Infer<typeof emailProblemValidator> = {
          bookingId: booking._id,
          course: { deleted: course.deletedAt !== null, id: course._id, title: course.title },
          id: delivery._id,
          kind: delivery.kind,
          participantName: booking.participant.name,
          problem: delivery.problem,
          reference: booking.reference,
          status: delivery.status,
          statusAt: delivery.statusAt,
          to: delivery.to,
        };
        return [problem];
      }),
    );
    return problems.flat();
  },
  returns: v.union(v.array(emailProblemValidator), v.null()),
});

/**
 * Admins: Sofie has dealt with an email that didn't arrive (she reached
 * the person another way), so `emailProblems` no longer lists it. The
 * booking's card still shows its status. Throws `Not authenticated` / `Not
 * authorized` for anyone else; an unknown id changes nothing.
 */
export const dismissEmailProblem = mutation({
  args: { id: v.id("emailDeliveries") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const delivery = await ctx.db.get("emailDeliveries", args.id);
    if (delivery && delivery.dismissedAt === null) {
      await ctx.db.patch("emailDeliveries", delivery._id, { dismissedAt: Date.now() });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * The next number of `year`'s receipt series, e.g. `SBS-2027-0001`. The read,
 * the bump and the booking's patch are one transaction, so two receipts never
 * get the same number and a number is never skipped.
 */
async function takeReceiptNumber(ctx: MutationCtx, year: number) {
  const counter = await ctx.db
    .query("receiptCounters")
    .withIndex("by_year", (q) => q.eq("year", year))
    .unique();
  const sequence = counter?.next ?? 1;
  if (counter) {
    await ctx.db.patch("receiptCounters", counter._id, { next: sequence + 1 });
  } else {
    await ctx.db.insert("receiptCounters", { next: sequence + 1, year });
  }
  return formatReceiptNumber({ sequence, year });
}

/** A booking being paid, and what its receipt copies. */
export type ReceiptIssue = {
  readonly booking: Pick<
    Doc<"bookings">,
    "amountSek" | "participant" | "reference" | "sessionIds" | "sessionsPerWeek"
  >;
  readonly course: Doc<"courses">;
  readonly issuedAt: number;
  readonly payment: { readonly method: PaymentMethod; readonly paidOn: string };
  readonly seller: StoredSeller;
};

/**
 * Issues the receipt of a booking that is being marked paid: takes the next
 * number of the series of `paidOn`'s year, and copies the course, the buyer
 * and the seller as they are now. The caller stores it on the booking in the
 * same transaction. Shared by `markPaid` and the demo seed.
 */
export async function issueReceipt(ctx: MutationCtx, issue: ReceiptIssue): Promise<StoredReceipt> {
  return buildReceipt({
    amountSek: issue.booking.amountSek,
    bookingReference: issue.booking.reference,
    buyerName: issue.booking.participant.name,
    course: issue.course,
    issuedAt: issue.issuedAt,
    number: await takeReceiptNumber(ctx, receiptYear(issue.payment.paidOn)),
    payment: issue.payment,
    seller: issue.seller,
    sessionIds: issue.booking.sessionIds,
    sessionsPerWeek: issue.booking.sessionsPerWeek,
  });
}

/**
 * Admins: the money for a booking has arrived. `paidOn` is the day it did
 * (`YYYY-MM-DD`, not after today in Stockholm) and `method` how. Issues the
 * receipt (the next number of the series of `paidOn`'s year), stores its
 * fixed copy on the booking, sets the booking `paid` and schedules the
 * receipt email, all in one transaction.
 *
 * Marking a paid booking again changes nothing and answers its receipt
 * number with `alreadyPaid: true`. Throws `Not authenticated` / `Not
 * authorized` for anyone who isn't an admin, and a `ConvexError`
 * `BookingAdminError` (`BOOKING_NOT_FOUND`, `BOOKING_CANCELLED`,
 * `PAID_ON_INVALID`, `SELLER_MISSING`) otherwise.
 */
export const markPaid = mutation({
  args: { bookingId: v.id("bookings"), method: paymentMethodValidator, paidOn: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return throwAdminError("BOOKING_NOT_FOUND");
    }
    if (booking.receipt !== null) {
      return { alreadyPaid: true, receiptNumber: booking.receipt.number };
    }
    if (booking.status === "cancelled") {
      return throwAdminError("BOOKING_CANCELLED");
    }
    const now = Date.now();
    if (!isIsoDate(args.paidOn) || args.paidOn > stockholmDate(now)) {
      return throwAdminError("PAID_ON_INVALID");
    }
    const seller = await getStoredSeller(ctx);
    if (!seller) {
      return throwAdminError("SELLER_MISSING");
    }
    const course = await ctx.db.get("courses", booking.courseId);
    if (!course) {
      // Courses are only ever soft-deleted, so a booking's course row exists.
      throw new Error("The booking's course is gone");
    }
    const receipt = await issueReceipt(ctx, {
      booking,
      course,
      issuedAt: now,
      payment: { method: args.method, paidOn: args.paidOn },
      seller,
    });
    await ctx.db.patch("bookings", booking._id, {
      receipt,
      state: { at: now, kind: "paid", receipt },
      status: "paid",
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.bookingEmail.sendReceiptEmail, {
      bookingId: booking._id,
    });
    return { alreadyPaid: false, receiptNumber: receipt.number };
  },
  returns: v.object({ alreadyPaid: v.boolean(), receiptNumber: v.string() }),
});

/**
 * Admins: cancel a booking that isn't paid, which frees its places.
 * Cancelling a cancelled booking changes nothing. Throws `Not
 * authenticated` / `Not authorized` for anyone who isn't an admin, and a
 * `ConvexError` `BookingAdminError`: `BOOKING_NOT_FOUND`, or `BOOKING_PAID`
 * for a paid booking (no refunds or credit receipts yet).
 */
export const cancel = mutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return throwAdminError("BOOKING_NOT_FOUND");
    }
    if (booking.status === "paid") {
      return throwAdminError("BOOKING_PAID");
    }
    if (booking.status === "booked") {
      const now = Date.now();
      await ctx.db.patch("bookings", booking._id, {
        state: { at: now, kind: "cancelled" },
        status: "cancelled",
        updatedAt: now,
      });
    }
    return null;
  },
  returns: v.null(),
});

// ---------------------------------------------------------------------------
// Internal steps for `bookingEmail.ts`. They hand the actions only what an
// email prints: never the personnummer, sealed or not, and never the address.

const emailParticipantValidator = v.object({ email: v.string(), name: v.string() });

/**
 * What the confirmation and the admins' notification are written from, and
 * whether the admins were already notified. `null` for a booking that
 * doesn't exist.
 */
export const bookingEmailContext = internalQuery({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    if (!booking || !course) {
      return null;
    }
    const notification = await ctx.db
      .query("emailDeliveries")
      .withIndex("by_bookingId_and_kind", (q) =>
        q.eq("bookingId", booking._id).eq("kind", "notification"),
      )
      .first();
    return {
      accessTokenEncrypted: booking.accessTokenEncrypted,
      booking: {
        amountSek: booking.amountSek,
        createdAt: booking.createdAt,
        details: bookingDetailsFromStored(booking.details),
        locale: booking.locale,
        participant: {
          email: booking.participant.email,
          name: booking.participant.name,
        },
        reference: booking.reference,
        sessionIds: booking.sessionIds,
      },
      course: {
        id: course._id,
        kind: course.kind,
        sessions: course.sessions,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      notified: notification !== null,
      notifyEmails: await adminNotificationEmails(ctx),
      payment: await getSellerPayment(ctx),
    };
  },
  returns: v.union(
    v.object({
      accessTokenEncrypted: v.string(),
      booking: v.object({
        amountSek: v.number(),
        createdAt: v.number(),
        details: bookingDetailsValidator,
        locale: supportedLocaleValidator,
        participant: emailParticipantValidator,
        reference: v.string(),
        sessionIds: v.array(v.string()),
      }),
      course: v.object({
        id: v.string(),
        kind: courseKindValidator,
        sessions: v.array(courseSessionValidator),
        startDate: v.string(),
        title: localizedValidator,
        venue: courseVenueValidator,
        weeks: v.number(),
      }),
      notified: v.boolean(),
      notifyEmails: v.array(v.string()),
      payment: v.union(sellerPaymentValidator, v.null()),
    }),
    v.null(),
  ),
});

/**
 * The course and the days a booking chose, for its calendar links: `null`
 * once the course is off the site (deleted or back to draft, so the links
 * would lead nowhere) or has none of those days any more.
 */
async function bookedCalendar(ctx: Pick<QueryCtx, "db">, booking: Doc<"bookings">) {
  const course = await getLiveCourse(ctx, booking.courseId);
  if (!course || course.status === "draft") {
    return null;
  }
  const sessions = bookedSessions(course.sessions, booking.sessionIds);
  return sessions.length === 0
    ? null
    : {
        // By id, the link that outlives a rename (`calendarLinks.ts`).
        courseRef: course._id,
        sessions: sessions.map((session) => ({ id: session.id, weekday: session.weekday })),
      };
}

/**
 * What the receipt email is written from: the receipt as stored, its
 * seller's organisation number still sealed (the action opens it). `null`
 * for a booking with no receipt, or whose receipt was already emailed.
 */
export const receiptEmailContext = internalQuery({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking || booking.receipt === null || booking.emails.receiptSentAt !== null) {
      return null;
    }
    return {
      accessTokenEncrypted: booking.accessTokenEncrypted,
      calendar: await bookedCalendar(ctx, booking),
      locale: booking.locale,
      participant: { email: booking.participant.email, name: booking.participant.name },
      receipt: booking.receipt,
    };
  },
  returns: v.union(
    v.object({
      accessTokenEncrypted: v.string(),
      calendar: v.union(
        v.object({
          courseRef: v.string(),
          sessions: v.array(v.object({ id: v.string(), weekday: weekdayValidator })),
        }),
        v.null(),
      ),
      locale: supportedLocaleValidator,
      participant: emailParticipantValidator,
      receipt: receiptValidator,
    }),
    v.null(),
  ),
});

/** One of a booking's emails went out. */
export const markEmailed = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    email: v.union(v.literal("confirmation"), v.literal("receipt")),
  },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return null;
    }
    const emails = booking.emails;
    const now = Date.now();
    await ctx.db.patch("bookings", booking._id, {
      adminNoticeState:
        args.email === "confirmation" && booking.adminNoticeState?.kind !== "sent"
          ? { at: now, kind: "sent" }
          : booking.adminNoticeState,
      emails:
        args.email === "confirmation"
          ? { ...emails, confirmationSentAt: emails.confirmationSentAt ?? now }
          : { ...emails, receiptSentAt: emails.receiptSentAt ?? now },
    });
    return null;
  },
  returns: v.null(),
});

/**
 * Deploy step (`configure:vercel`, every target): brings every booking's
 * `state` and `adminNoticeState` to their current shape, so a later deploy
 * can make them required. Safe to run again; answers how many it changed.
 *
 * - `state`: written from `status` where missing (cancelled, paid with its
 *   receipt, else reserved since booking); the first shape rewritten
 *   (`reserved` without its deadline, `announced` and `confirmed` as
 *   `reserved`).
 * - `adminNoticeState`: the first shape's `adminNotifiedAt`, or the
 *   confirmation's going (when the admins were told before), as `sent`;
 *   a reserved booking whose admins are due to hear keeps its deadline as
 *   `pending`; any other as `sent` when booked (they see it on /admin).
 */
export const backfillState = internalMutation({
  args: {},
  handler: async (ctx) => {
    let written = 0;
    // Production has a handful of bookings: one pass over them all.
    for await (const booking of ctx.db.query("bookings")) {
      const old = booking.state;
      let state: BookingState;
      if (old === undefined) {
        if (booking.status === "cancelled") {
          state = { at: booking.updatedAt, kind: "cancelled" };
        } else if (booking.status === "paid" && booking.receipt) {
          state = { at: booking.updatedAt, kind: "paid", receipt: booking.receipt };
        } else {
          state = { kind: "reserved", since: booking.createdAt };
        }
      } else if (old.kind === "announced" || old.kind === "confirmed" || old.kind === "reserved") {
        state = { kind: "reserved", since: "since" in old ? old.since : booking.createdAt };
      } else {
        state = old;
      }
      let notice: AdminNoticeState;
      if (booking.adminNoticeState) {
        notice = booking.adminNoticeState;
      } else if (old && "adminNotifiedAt" in old) {
        notice = { at: old.adminNotifiedAt, kind: "sent" };
      } else if (old && "notifyBy" in old) {
        notice = { kind: "pending", notifyBy: old.notifyBy };
      } else {
        notice = { at: booking.emails.confirmationSentAt ?? booking.createdAt, kind: "sent" };
      }
      const current =
        old !== undefined &&
        (old.kind === "paid" || old.kind === "cancelled" || !("notifyBy" in old)) &&
        old.kind !== "announced" &&
        old.kind !== "confirmed";
      if (!current || booking.adminNoticeState === undefined) {
        await ctx.db.patch("bookings", booking._id, { adminNoticeState: notice, state });
        written += 1;
      }
    }
    return { written };
  },
  returns: v.object({ written: v.number() }),
});
