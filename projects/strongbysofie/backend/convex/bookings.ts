/**
 * Bookings: the public `start`, `byToken`, `giveEmail` and `retryPayment`,
 * the admin reads (`listForCourse`, `listAll`, `personalData`, `counts`) and
 * writes (`markPaid` for an invoiced booking, `cancel`), and the internal
 * steps the emails (`bookingEmail.ts`) run. A booking is paid with Swish to
 * be confirmed (`swish.ts`); the backend README's Bookings and Swish
 * sections describe the flow.
 */
import { RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import type { Infer, PropertyValidators } from "convex/values";
import { hashAccessToken, isAccessToken, newAccessToken } from "../src/accessToken";
import {
  BOOKING_REFERENCE_LENGTH,
  bookingReferenceFromBytes,
  participantNamePartsFromStored,
} from "../src/bookings";
import type {
  BookingConfirmation,
  BookingPageState,
  BookingStatus,
  BookingView,
  GiveEmailResult,
  ManualPaymentMethod,
  RetryOffer,
  RetryPaymentResult,
  RetryProblem,
} from "../src/bookings";
import { BOOKING_PROBLEMS, checkBooking, normalizeEmail } from "../src/bookingRules";
import type {
  BookingProblem,
  BookingRejected,
  BookingRejection,
  BookingStartResult,
} from "../src/bookingRules";
import { bookedSessions } from "../src/calendarLinks";
import { hasEnded, isIsoDate } from "../src/courseRules";
import { EMAIL_PROBLEM_STATUSES, isEmailProblem } from "../src/emailDeliveries";
import { payeeAlias } from "../src/payment";
import { buildReceipt, formatReceiptNumber, receiptYear } from "../src/receipts";
import type { ReceiptPayment, StoredReceipt } from "../src/receipts";
import type { StoredSeller } from "../src/seller";
import { instructionIdFromUuid } from "../src/swish/paymentRequest";
import { stockholmDate } from "../src/timeZone";
import { components, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, internalQuery, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { bookingEmail } from "./bookingEmailMachine";
import {
  bookingEmailStatuses,
  latestConfirmation,
  notificationConfirmationStatus,
  statusOf,
} from "./emailDeliveries";
import {
  bookingEmailKindValidator,
  bookingEmailStatusValidator,
  confirmationPhase,
  emailDeliveryProblemStatusValidator,
} from "./bookingEmailValidators";
import { booking as bookingMachine } from "./bookingMachine";
import type { BookingState } from "./bookingValidators";
import { mutation as machineMutation } from "./machines";
import {
  bookingDetailsValidator,
  bookingStatusValidator,
  manualPaymentMethodValidator,
  participantContactValidator,
  participantInputValidator,
  postalAddressValidator,
  receiptPaymentValidator,
  receiptValidator,
} from "./bookingValidators";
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
import { openWithDeploymentKey, personPseudonym, sealWithDeploymentKey } from "./personalData";
import { getSellerPayment, getStoredSeller } from "./settings";

/**
 * The booking rate limits (`@convex-dev/rate-limiter`, mounted in
 * `convex.config.ts`), token buckets that refill evenly: 3 bookings per
 * person (by personnummer, as `personPseudonym`, so also without an email)
 * and 3 per email address when one is given, per 10 minutes
 * (`TOO_MANY_ATTEMPTS`); 30 site-wide per minute (`BUSY`); and per
 * booking, 3 emails given on its page per hour (`giveEmail`) and 5 new
 * tries to pay per 10 minutes (`retryPayment`). Only a booking that is made
 * takes a token (`bookings.start`); none is ever given back, as no booking
 * is removed.
 */
export const bookingRateLimiter = new RateLimiter(components.rateLimiter, {
  bookingsPerEmail: { capacity: 3, kind: "token bucket", period: 10 * 60_000, rate: 3 },
  bookingsPerPerson: { capacity: 3, kind: "token bucket", period: 10 * 60_000, rate: 3 },
  bookingsSiteWide: { capacity: 30, kind: "token bucket", period: 60_000, rate: 30 },
  confirmationEmailChanges: { capacity: 3, kind: "token bucket", period: 60 * 60_000, rate: 3 },
  paymentRetries: { capacity: 5, kind: "token bucket", period: 10 * 60_000, rate: 5 },
});

/**
 * What `bookings.markPaid` and `bookings.cancel` throw, as `ConvexError`
 * data, when they can't do what was asked.
 *
 * - `BOOKING_NOT_FOUND`: no booking has that id.
 * - `BOOKING_CANCELLED` (`markPaid`): a cancelled booking can't be paid.
 * - `BOOKING_NOT_INVOICED` (`markPaid`): only an invoiced (legacy) booking
 *   is marked paid by hand; every other is paid with Swish.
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
    | "BOOKING_NOT_INVOICED"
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

/** Who a booking's rate limits count: the person (always) and their email (when given). */
type RateLimitKeys = { readonly email: string | null; readonly person: string };

/** Which rate limits a booking by `keys` would break, without taking a token. */
async function rateLimitProblems(
  ctx: Parameters<typeof bookingRateLimiter.check>[0],
  keys: RateLimitKeys,
) {
  const perPerson = await bookingRateLimiter.check(ctx, "bookingsPerPerson", { key: keys.person });
  const perEmail =
    keys.email === null
      ? { ok: true }
      : await bookingRateLimiter.check(ctx, "bookingsPerEmail", { key: keys.email });
  const siteWide = await bookingRateLimiter.check(ctx, "bookingsSiteWide");
  const problems: Array<BookingProblem> = [];
  if (!perPerson.ok || !perEmail.ok) {
    problems.push("TOO_MANY_ATTEMPTS");
  }
  if (!siteWide.ok) {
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

/** A fresh id for a Swish payment request (`INSTRUCTION_ID_PATTERN`). */
function newInstructionId() {
  return instructionIdFromUuid(crypto.randomUUID());
}

/** `ParticipantContact` (`src/bookings.ts`) and the full name, as `start` answers them. */
const confirmationParticipantValidator = v.object({
  contact: participantContactValidator,
  name: v.string(),
});

/** The course as a booking's answers show it. */
const bookedCourseValidator = v.object({
  id: v.string(),
  kind: courseKindValidator,
  slug: v.string(),
  startDate: v.string(),
  title: localizedValidator,
  venue: courseVenueValidator,
  weeks: v.number(),
});

/** `BookingConfirmation` (`src/bookings.ts`): what `start` answers. */
const bookingConfirmationValidator = v.object({
  accessToken: v.string(),
  amountSek: v.number(),
  course: bookedCourseValidator,
  participant: confirmationParticipantValidator,
  reference: v.string(),
  sessions: v.array(courseSessionValidator),
  sessionsPerWeek: v.number(),
  status: v.literal("paying"),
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
 * Books a place, to be paid with Swish. A mutation, so the browser never
 * waits on Swish: it checks the request against the course
 * (`checkBooking`), that Sofie has a Swish number saved
 * (`PAYMENT_NOT_SET_UP`), the rate limits (`bookingRateLimiter`) and the
 * places left on each chosen session day, and makes the booking
 * (`PARTICIPANT_BOOKED`: the booking machine's `requestingPayment`, the
 * personnummer sealed), all in one transaction, so two people can't take
 * the last place. Its places are held while it is paid (at most 4
 * minutes, `PAYMENT_WINDOW_MS`), and the machine's `requestPayment` job
 * sends the Swish request. The form then goes to the booking's page
 * (`byToken`), which follows the payment live. Nothing is confirmed, and
 * nothing is emailed to anyone, until Swish reports it paid.
 *
 * Answers `BookingStartResult`: the booking the browser goes on with
 * (`BookingConfirmation`, with the token: the only handle the browser
 * gets), or why there is none (`BookingRejection`). A rejection is
 * returned, never thrown: Convex reports every function that throws, a
 * `ConvexError` too, to Sentry, and a person's mistake isn't an error.
 */
export const start = machineMutation({
  args: startArgsValidator,
  handler: async (ctx, args): Promise<BookingStartResult> => {
    const now = Date.now();
    const course = await getLiveCourse(ctx, args.courseId);
    const check = checkBooking({ course, request: args, today: stockholmDate(now) });
    if (!check.ok) {
      return rejected({ fullSessionIds: [], problems: [...check.problems] });
    }
    if (course === null) {
      return rejected({ fullSessionIds: [], problems: ["COURSE_NOT_FOUND"] });
    }
    const swishNumber = payeeAlias(await getSellerPayment(ctx));
    if (swishNumber === null) {
      console.error("booking.payment_not_set_up");
      return rejected({ fullSessionIds: [], problems: ["PAYMENT_NOT_SET_UP"] });
    }
    const accepted = check.booking;
    const contact = accepted.participant.contact;
    const keys: RateLimitKeys = {
      email: contact.kind === "email" ? contact.email : null,
      person: await personPseudonym(accepted.participant.personalNumber),
    };
    const limited = await rateLimitProblems(ctx, keys);
    if (limited.length > 0) {
      return rejected({ fullSessionIds: [], problems: limited });
    }
    const full = await fullSessionIds(ctx, { course, sessionIds: accepted.sessionIds });
    if (full.length > 0) {
      return rejected({ fullSessionIds: full, problems: ["SESSION_FULL"] });
    }

    const reference = await uniqueReference(ctx);
    const accessToken = newAccessToken();
    await bookingMachine.create(
      ctx,
      {
        accessTokenEncrypted: await sealWithDeploymentKey(accessToken),
        accessTokenHash: await hashAccessToken(accessToken),
        amountSek: accepted.amountSek,
        courseId: course._id,
        createdAt: now,
        details: accepted.details,
        locale: args.locale,
        participant: {
          address: accepted.participant.address,
          contact,
          name: accepted.participant.name,
          nameParts: {
            firstName: accepted.participant.firstName,
            kind: "firstAndLast",
            lastName: accepted.participant.lastName,
          },
          personalNumberEncrypted: await sealWithDeploymentKey(accepted.participant.personalNumber),
        },
        reference,
        sessionIds: [...accepted.sessionIds],
        sessionsPerWeek: accepted.sessionsPerWeek,
        updatedAt: now,
      },
      { instructionId: newInstructionId(), payeeAlias: swishNumber, type: "PARTICIPANT_BOOKED" },
    );
    await bookingRateLimiter.limit(ctx, "bookingsPerPerson", { key: keys.person });
    if (keys.email !== null) {
      await bookingRateLimiter.limit(ctx, "bookingsPerEmail", { key: keys.email });
    }
    await bookingRateLimiter.limit(ctx, "bookingsSiteWide");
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
      participant: { contact, name: accepted.participant.name },
      reference,
      sessions: accepted.sessionIds.flatMap(
        (id) => course.sessions.find((session) => session.id === id) ?? [],
      ),
      sessionsPerWeek: accepted.sessionsPerWeek,
      status: "paying",
    };
    return { booking: confirmation, outcome: "booked" };
  },
  returns: v.union(
    v.object({ booking: bookingConfirmationValidator, outcome: v.literal("booked") }),
    bookingRejectedValidator,
  ),
});

/**
 * Whether the participant may give an email on the booking's page, as the
 * page offers it (`byToken`'s `canGiveEmail`) and `giveEmail` allows it:
 * not cancelled, and either none was given, or its latest confirmation was
 * refused or didn't arrive for its address (a bounce after it was
 * delivered too). One still being tried or merely delayed isn't the
 * address's trouble.
 */
function canGiveEmail(booking: Doc<"bookings">, latest: Doc<"bookingEmails"> | null) {
  if (booking.state.kind === "cancelled") {
    return false;
  }
  if (booking.participant.contact.kind === "none") {
    return true;
  }
  return latest !== null && confirmationPhase(latest.state) === "undelivered";
}

/**
 * The participant gives an email on the booking's page: one for a booking
 * made without, or another for a confirmation that didn't arrive. Public:
 * the token is the key, as for `byToken`. Answers `NOT_FOUND` for a token
 * that is nobody's, `NOT_NEEDED` when the page doesn't offer it
 * (`canGiveEmail`), `EMAIL_INVALID` for an address `checkBooking` would
 * refuse, and `TOO_MANY_ATTEMPTS` after three in an hour per booking
 * (`bookingRateLimiter`). Otherwise it stores the email and sends the
 * booking `PARTICIPANT_GAVE_EMAIL`: a paid booking's confirmation (with its
 * receipt) goes there at once, the one before replaced (its problem marked
 * handled, or its retries stopped); an unpaid one's goes there once it is
 * paid. Logged by reference, never an address.
 */
export const giveEmail = machineMutation({
  args: { email: v.string(), token: v.string() },
  handler: async (ctx, args): Promise<GiveEmailResult> => {
    const booking = await bookingOfToken(ctx, args.token);
    if (!booking) {
      return { outcome: "rejected", problem: "NOT_FOUND" };
    }
    if (!canGiveEmail(booking, await latestConfirmation(ctx, booking._id))) {
      return { outcome: "rejected", problem: "NOT_NEEDED" };
    }
    const email = normalizeEmail(args.email);
    if (email === null) {
      return { outcome: "rejected", problem: "EMAIL_INVALID" };
    }
    const allowed = await bookingRateLimiter.limit(ctx, "confirmationEmailChanges", {
      key: booking._id,
    });
    if (!allowed.ok) {
      return { outcome: "rejected", problem: "TOO_MANY_ATTEMPTS" };
    }
    await ctx.db.patch("bookings", booking._id, {
      participant: { ...booking.participant, contact: { email, kind: "email" } },
      updatedAt: Date.now(),
    });
    // A paid (or invoiced) booking's confirmation goes there now, the one before replaced.
    await bookingMachine.send(ctx, booking._id, { to: email, type: "PARTICIPANT_GAVE_EMAIL" });
    console.log("booking.email_given", { reference: booking.reference });
    return { outcome: "given" };
  },
  returns: v.union(
    v.object({ outcome: v.literal("given") }),
    v.object({
      outcome: v.literal("rejected"),
      problem: v.union(
        v.literal("EMAIL_INVALID"),
        v.literal("NOT_FOUND"),
        v.literal("NOT_NEEDED"),
        v.literal("TOO_MANY_ATTEMPTS"),
      ),
    }),
  ),
});

/**
 * Why a booking that went unpaid (`paymentFailed`, `expired`) can't be paid
 * again now, or `null` when it can: its course must still be open and not
 * over, its days still have a place each (it holds none meanwhile), and
 * Sofie's Swish number be saved.
 */
async function retryProblem(
  ctx: QueryCtx,
  opts: { booking: Doc<"bookings">; course: Doc<"courses"> | null },
): Promise<RetryProblem | null> {
  const course = opts.course;
  if (!course || course.status !== "open") {
    return "COURSE_NOT_OPEN";
  }
  if (hasEnded({ course, today: stockholmDate(Date.now()) })) {
    return "COURSE_ENDED";
  }
  if (payeeAlias(await getSellerPayment(ctx)) === null) {
    return "PAYMENT_NOT_SET_UP";
  }
  const full = await fullSessionIds(ctx, { course, sessionIds: opts.booking.sessionIds });
  return full.length > 0 ? "SESSION_FULL" : null;
}

/**
 * The participant tries to pay again, from the booking's page, after Swish
 * ended the request unpaid or it ran out. Public: the token is the key.
 * Answers `NOT_FOUND` for a token that is nobody's, `NOT_NEEDED` unless
 * the booking is `paymentFailed` or `expired`, `COURSE_NOT_OPEN`,
 * `COURSE_ENDED`, `SESSION_FULL` or `PAYMENT_NOT_SET_UP` when it can't be
 * paid now (`retryProblem`), and `TOO_MANY_ATTEMPTS` after five in ten
 * minutes per booking. Otherwise it sends `PARTICIPANT_RETRIED`: its places
 * are held again, and a new Swish request is sent, for the booking's own
 * amount. In one transaction with the check, so two can't take the last
 * place.
 */
export const retryPayment = machineMutation({
  args: { token: v.string() },
  handler: async (ctx, args): Promise<RetryPaymentResult> => {
    const booking = await bookingOfToken(ctx, args.token);
    if (!booking) {
      return { outcome: "rejected", problem: "NOT_FOUND" };
    }
    if (booking.state.kind !== "paymentFailed" && booking.state.kind !== "expired") {
      return { outcome: "rejected", problem: "NOT_NEEDED" };
    }
    const course = await getLiveCourse(ctx, booking.courseId);
    const problem = await retryProblem(ctx, { booking, course });
    const swishNumber = payeeAlias(await getSellerPayment(ctx));
    if (problem !== null || swishNumber === null) {
      return { outcome: "rejected", problem: problem ?? "PAYMENT_NOT_SET_UP" };
    }
    const allowed = await bookingRateLimiter.limit(ctx, "paymentRetries", { key: booking._id });
    if (!allowed.ok) {
      return { outcome: "rejected", problem: "TOO_MANY_ATTEMPTS" };
    }
    await bookingMachine.send(ctx, booking._id, {
      instructionId: newInstructionId(),
      payeeAlias: swishNumber,
      type: "PARTICIPANT_RETRIED",
    });
    await ctx.db.patch("bookings", booking._id, { updatedAt: Date.now() });
    return { outcome: "retrying" };
  },
  returns: v.union(
    v.object({ outcome: v.literal("retrying") }),
    v.object({
      outcome: v.literal("rejected"),
      problem: v.union(
        v.literal("COURSE_ENDED"),
        v.literal("COURSE_NOT_OPEN"),
        v.literal("NOT_FOUND"),
        v.literal("NOT_NEEDED"),
        v.literal("PAYMENT_NOT_SET_UP"),
        v.literal("SESSION_FULL"),
        v.literal("TOO_MANY_ATTEMPTS"),
      ),
    }),
  ),
});

/** A booking's status as the admin pages list it (`BookingStatus` in `src/bookings.ts`). */
function adminStatus(state: BookingState): BookingStatus {
  switch (state.kind) {
    case "requestingPayment":
    case "awaitingPayment":
      return "paying";
    case "paymentFailed":
    case "expired":
      return "unpaid";
    case "reserved":
      return "invoiced";
    case "paid":
    case "cancelled":
      return state.kind;
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

/** A booking's receipt: the `paid` state's, `null` before. */
function receiptOf(state: BookingState) {
  return state.kind === "paid" ? state.receipt : null;
}

/** How a paid booking's money came, as the admin lists say it: `swish`, or how an admin said it came. */
function paymentMethodOf(receipt: StoredReceipt | null): ManualPaymentMethod | null {
  if (receipt === null) {
    return null;
  }
  return receipt.payment.method === "swish" ? "swish" : receipt.payment.via;
}

/** The booking a page's token names; `null` for anything that isn't one (never hashed then). */
async function bookingOfToken(ctx: QueryCtx, token: string) {
  if (!isAccessToken(token)) {
    return null;
  }
  const accessTokenHash = await hashAccessToken(token);
  return await ctx.db
    .query("bookings")
    .withIndex("by_accessTokenHash", (q) => q.eq("accessTokenHash", accessTokenHash))
    .unique();
}

const retryOfferValidator = v.union(
  v.object({ kind: v.literal("available") }),
  v.object({
    kind: v.literal("unavailable"),
    problem: v.union(
      v.literal("COURSE_ENDED"),
      v.literal("COURSE_NOT_OPEN"),
      v.literal("PAYMENT_NOT_SET_UP"),
      v.literal("SESSION_FULL"),
    ),
  }),
);

/** `ConfirmationPhase` (`src/emailDeliveries.ts`). */
const confirmationPhaseValidator = v.union(
  v.literal("accepted"),
  v.literal("delivered"),
  v.literal("held"),
  v.literal("retrying"),
  v.literal("sending"),
  v.literal("sent"),
  v.literal("undelivered"),
  v.literal("unknown"),
);

/** `BookingView` (`src/bookings.ts`): what `byToken` answers. */
const bookingViewValidator = bookingConfirmationValidator
  .omit("accessToken", "participant", "status")
  .extend({
    /** Whether the page offers to give an email (`canGiveEmail`). */
    canGiveEmail: v.boolean(),
    participant: v.object({
      contact: v.union(
        v.object({
          confirmation: confirmationPhaseValidator,
          email: v.string(),
          kind: v.literal("email"),
        }),
        v.object({ kind: v.literal("none") }),
      ),
      name: v.string(),
    }),
    /** `BookingPageState`. */
    state: v.union(
      v.object({ kind: v.literal("startingPayment") }),
      v.object({ expiresAt: v.number(), kind: v.literal("awaitingPayment"), token: v.string() }),
      v.object({
        kind: v.literal("paymentFailed"),
        reason: v.union(v.literal("declined"), v.literal("error")),
        retry: retryOfferValidator,
      }),
      v.object({ kind: v.literal("expired"), retry: retryOfferValidator }),
      v.object({ kind: v.literal("paid"), paidOn: v.string(), receiptNumber: v.string() }),
      v.object({ kind: v.literal("invoiced") }),
      v.object({ kind: v.literal("cancelled") }),
    ),
  });

/**
 * The booking whose page `token` opens (`/booking/<token>`), as that page
 * shows it, live: what was booked and where it stands (`BookingPageState`):
 * its Swish payment on its way (with the token the Swish app opens),
 * unpaid (and whether it may be paid again), paid (with its receipt's
 * number), or cancelled; and its email, if it has one, with where the
 * confirmation is. No sign-in: the token is the key. It is hashed and
 * looked up by the hash; `null` for anything that isn't a booking's token.
 * Never the personnummer or the address.
 */
export const byToken = query({
  args: { token: v.string() },
  handler: async (ctx, args): Promise<BookingView | null> => {
    const booking = await bookingOfToken(ctx, args.token);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    if (!booking || !course) {
      return null;
    }
    const latest = await latestConfirmation(ctx, booking._id);
    const contact = booking.participant.contact;
    const retry = async (): Promise<RetryOffer> => {
      const problem = await retryProblem(ctx, {
        booking,
        course: await getLiveCourse(ctx, booking.courseId),
      });
      return problem === null ? { kind: "available" } : { kind: "unavailable", problem };
    };
    const state = booking.state;
    let pageState: BookingPageState;
    switch (state.kind) {
      case "requestingPayment": {
        pageState = { kind: "startingPayment" };
        break;
      }
      case "awaitingPayment": {
        pageState = { expiresAt: state.expiresAt, kind: "awaitingPayment", token: state.token };
        break;
      }
      case "paymentFailed": {
        pageState = { kind: "paymentFailed", reason: state.failure.kind, retry: await retry() };
        break;
      }
      case "expired": {
        pageState = { kind: "expired", retry: await retry() };
        break;
      }
      case "paid": {
        pageState = {
          kind: "paid",
          paidOn: state.receipt.payment.paidOn,
          receiptNumber: state.receipt.number,
        };
        break;
      }
      case "reserved": {
        pageState = { kind: "invoiced" };
        break;
      }
      case "cancelled": {
        pageState = { kind: "cancelled" };
        break;
      }
      default: {
        const _exhaustive: never = state;
        return _exhaustive;
      }
    }
    return {
      amountSek: booking.amountSek,
      canGiveEmail: canGiveEmail(booking, latest),
      course: {
        id: course._id,
        kind: course.kind,
        slug: course.slug,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      participant: {
        contact:
          contact.kind === "email"
            ? {
                // None sent yet (not paid yet, or a booking from before they were rows): `unknown`.
                confirmation: latest ? confirmationPhase(latest.state) : "unknown",
                email: contact.email,
                kind: "email",
              }
            : contact,
        name: booking.participant.name,
      },
      reference: booking.reference,
      sessions: booking.sessionIds.flatMap(
        (id) => course.sessions.find((session) => session.id === id) ?? [],
      ),
      sessionsPerWeek: booking.sessionsPerWeek,
      state: pageState,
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
  createdAt: v.number(),
  details: bookingDetailsValidator,
  emails: v.array(bookingEmailStatusValidator),
  id: v.id("bookings"),
  locale: supportedLocaleValidator,
  /** `YYYY-MM-DD`, the day the money arrived; `null` unless `paid`. */
  paidOn: v.union(v.string(), v.null()),
  participant: v.object({
    address: postalAddressValidator,
    contact: participantContactValidator,
    ...namePartsValidator.fields,
    /** The full name, "First Last". */
    name: v.string(),
    /** Twelve digits, `YYYYMMDDNNNN`; `null` if it can't be opened with this deployment's key. */
    personalNumber: v.union(v.string(), v.null()),
  }),
  /** How the money came (`swish`, or how an admin said for an invoiced booking); `null` unless `paid`. */
  paymentMethod: v.union(manualPaymentMethodValidator, v.null()),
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
      .withIndex("by_courseId_and_state_kind", (q) => q.eq("courseId", courseId))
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
    return bookings.map((booking, index): Infer<typeof adminBookingValidator> => {
      const receipt = receiptOf(booking.state);
      return {
        amountSek: booking.amountSek,
        createdAt: booking.createdAt,
        details: booking.details,
        emails: emails[index] ?? [],
        id: booking._id,
        locale: booking.locale,
        paidOn: receipt?.payment.paidOn ?? null,
        participant: {
          address: booking.participant.address,
          contact: booking.participant.contact,
          ...participantNamePartsFromStored(booking.participant.nameParts),
          name: booking.participant.name,
          personalNumber: personalNumbers[index] ?? null,
        },
        paymentMethod: paymentMethodOf(receipt),
        receiptNumber: receipt?.number ?? null,
        reference: booking.reference,
        sessionIds: booking.sessionIds,
        sessionsPerWeek: booking.sessionsPerWeek,
        status: adminStatus(booking.state),
        updatedAt: booking.updatedAt,
      };
    });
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
    contact: participantContactValidator,
    ...namePartsValidator.fields,
    /** The full name, "First Last". */
    name: v.string(),
  }),
  /** `null` unless `paid`. */
  paymentMethod: v.union(manualPaymentMethodValidator, v.null()),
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
      const receipt = receiptOf(booking.state);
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
          paidOn: receipt?.payment.paidOn ?? null,
          participant: {
            contact: booking.participant.contact,
            ...participantNamePartsFromStored(booking.participant.nameParts),
            name: booking.participant.name,
          },
          paymentMethod: paymentMethodOf(receipt),
          receiptNumber: receipt?.number ?? null,
          reference: booking.reference,
          sessions: booking.sessionIds.flatMap(
            (id) => course.sessions.find((session) => session.id === id) ?? [],
          ),
          status: adminStatus(booking.state),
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
 * Admins: for every live course, how many bookings hold places unpaid
 * (`paying`, or `invoiced` from before Swish) and how many are `paid`, and
 * the places left on each of its session days (`null` for no limit), as
 * `courses.listPublic` counts them but for drafts too. `null` for anyone
 * else.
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
          courseId: course._id,
          paid: held.filter((booking) => booking.state.kind === "paid").length,
          sessions: sessions.map((session) => ({ id: session.id, spotsLeft: session.spotsLeft })),
          unpaid: held.filter((booking) => booking.state.kind !== "paid").length,
        };
      }),
    );
  },
  returns: v.union(
    v.array(
      v.object({
        courseId: v.id("courses"),
        paid: v.number(),
        /** Holding places unpaid: paying now, or invoiced (legacy). */
        sessions: v.array(v.object({ id: v.string(), spotsLeft: v.union(v.number(), v.null()) })),
        unpaid: v.number(),
      }),
    ),
    v.null(),
  ),
});

/** As many problems of each status as `emailProblems` lists. */
const MAX_LISTED_EMAIL_PROBLEMS = 50;

/** An email of a booking that didn't reach its reader, as the admin's overview lists it. */
const emailProblemValidator = v.object({
  /** Attempts made: "gav upp efter 12 försök". */
  attempts: v.number(),
  bookingId: v.id("bookings"),
  course: v.object({ deleted: v.boolean(), id: v.id("courses"), title: localizedValidator }),
  id: v.id("bookingEmails"),
  kind: bookingEmailKindValidator,
  participantName: v.string(),
  /** Resend's explanation, or the send's error. */
  problem: v.union(v.string(), v.null()),
  reference: v.string(),
  /**
   * Whether an admin may have it tried again (`retryEmail`): never sent for a
   * reason of ours or Resend's (`rejected` but not for the address, `gave_up`).
   */
  retryable: v.boolean(),
  status: emailDeliveryProblemStatusValidator,
  statusAt: v.number(),
  to: v.string(),
});

/**
 * Admins: the bookings' emails that didn't arrive (bounced, marked as spam,
 * failed, suppressed, refused when sent, or given up on after every retry) and that nobody has marked as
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
            .query("bookingEmails")
            .withIndex("by_state_kind_and_handledAt", (q) =>
              q.eq("state.kind", status).eq("state.handledAt", null),
            )
            .order("desc")
            .take(MAX_LISTED_EMAIL_PROBLEMS),
      ),
    );
    const deliveries = found.flat().toSorted((a, b) => b.state.at - a.state.at);
    const problems = await Promise.all(
      deliveries.map(async (delivery) => {
        const booking = await ctx.db.get("bookings", delivery.bookingId);
        const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
        const status = statusOf(delivery.state);
        if (!booking || !course || !isEmailProblem(status.status)) {
          return [];
        }
        const problem: Infer<typeof emailProblemValidator> = {
          attempts: status.attempts,
          bookingId: booking._id,
          course: { deleted: course.deletedAt !== null, id: course._id, title: course.title },
          id: delivery._id,
          kind: delivery.kind,
          participantName: booking.participant.name,
          problem: status.problem,
          reference: booking.reference,
          retryable:
            delivery.state.kind === "gave_up" ||
            (delivery.state.kind === "rejected" && delivery.state.failure !== "recipient"),
          status: status.status,
          statusAt: status.statusAt,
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
export const dismissEmailProblem = machineMutation({
  args: { id: v.id("bookingEmails") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (await ctx.db.get("bookingEmails", args.id)) {
      // Already handled, or not a problem: the machine refuses, and nothing changes.
      await bookingEmail.trySend(ctx, args.id, { type: "ADMIN_MARKED_HANDLED" });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Admins: try an email that was never sent again (`ADMIN_RETRIED`), once
 * what stopped it is fixed (the API key or domain, a bug): a fresh run of
 * attempts. Not for an address Resend refused (the participant gives
 * another). Throws `Not authenticated` / `Not authorized` for anyone else;
 * an email that can't be retried changes nothing.
 */
export const retryEmail = machineMutation({
  args: { id: v.id("bookingEmails") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (await ctx.db.get("bookingEmails", args.id)) {
      const result = await bookingEmail.trySend(ctx, args.id, { type: "ADMIN_RETRIED" });
      console.log("booking.email_retried_by_admin", { retried: result.status === "done" });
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
  readonly payment: ReceiptPayment;
  readonly seller: StoredSeller;
};

/**
 * Issues the receipt of a booking that is being marked paid: takes the next
 * number of the series of `paidOn`'s year, and copies the course, the buyer
 * and the seller as they are now. The caller stores it on the booking in the
 * same transaction. Shared by `swish.applyDecision`, `markPaid` and the demo
 * seed.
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
 * The receipt of a booking being marked paid (`issueReceipt`), from the
 * booking, its course and the seller as they are now: for
 * `swish.applyDecision` and `markPaid`, which call it in their own
 * transaction. Throws when one of the three is missing (a booking can't be
 * made, nor an invoiced one marked paid, without the seller).
 */
export const issueBookingReceipt = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    issuedAt: v.number(),
    payment: receiptPaymentValidator,
  },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    const seller = await getStoredSeller(ctx);
    if (!booking || !course || !seller) {
      // Courses are only ever soft-deleted, so a booking's course row exists.
      throw new Error("A receipt needs the booking, its course and the seller");
    }
    return await issueReceipt(ctx, {
      booking,
      course,
      issuedAt: args.issuedAt,
      payment: args.payment,
      seller,
    });
  },
  returns: receiptValidator,
});

/**
 * Admins: the money for an invoiced booking (legacy: booked before Swish
 * payments) has arrived. `paidOn` is the day it did (`YYYY-MM-DD`, not
 * after today in Stockholm) and `method` how. Issues the receipt (the next
 * number of the series of `paidOn`'s year, `legacyManual`), stores its fixed
 * copy in the booking's `paid` state (`ADMIN_MARKED_PAID`, whose step
 * queues the receipt email), all in one transaction.
 *
 * Marking a paid booking again changes nothing and answers its receipt
 * number with `alreadyPaid: true`. Throws `Not authenticated` / `Not
 * authorized` for anyone who isn't an admin, and a `ConvexError`
 * `BookingAdminError` (`BOOKING_NOT_FOUND`, `BOOKING_CANCELLED`,
 * `BOOKING_NOT_INVOICED` for one paid with Swish, `PAID_ON_INVALID`,
 * `SELLER_MISSING`) otherwise.
 */
export const markPaid = machineMutation({
  args: { bookingId: v.id("bookings"), method: manualPaymentMethodValidator, paidOn: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return throwAdminError("BOOKING_NOT_FOUND");
    }
    if (booking.state.kind === "paid") {
      return { alreadyPaid: true, receiptNumber: booking.state.receipt.number };
    }
    if (booking.state.kind === "cancelled") {
      return throwAdminError("BOOKING_CANCELLED");
    }
    if (booking.state.kind !== "reserved") {
      return throwAdminError("BOOKING_NOT_INVOICED");
    }
    const now = Date.now();
    if (!isIsoDate(args.paidOn) || args.paidOn > stockholmDate(now)) {
      return throwAdminError("PAID_ON_INVALID");
    }
    const seller = await getStoredSeller(ctx);
    if (!seller) {
      return throwAdminError("SELLER_MISSING");
    }
    // A nested mutation: the receipt counter is written with Convex's own ctx, as the seed's is.
    const receipt: StoredReceipt = await ctx.runMutation(internal.bookings.issueBookingReceipt, {
      bookingId: booking._id,
      issuedAt: now,
      payment: { method: "legacyManual", paidOn: args.paidOn, via: args.method },
    });
    // The receipt's email is queued by the machine (`markPaidWithEmail` creates it).
    await bookingMachine.send(ctx, booking._id, { receipt, type: "ADMIN_MARKED_PAID" });
    await ctx.db.patch("bookings", booking._id, { updatedAt: now });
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
export const cancel = machineMutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return throwAdminError("BOOKING_NOT_FOUND");
    }
    if (booking.state.kind === "paid") {
      return throwAdminError("BOOKING_PAID");
    }
    if (booking.state.kind !== "cancelled") {
      await bookingMachine.send(ctx, booking._id, { type: "ADMIN_CANCELLED" });
      await ctx.db.patch("bookings", booking._id, { updatedAt: Date.now() });
    }
    return null;
  },
  returns: v.null(),
});

// ---------------------------------------------------------------------------
// Internal steps for `bookingEmail.ts`. They hand the actions only what an
// email prints: never the personnummer, sealed or not, and never the address.

/**
 * How a booking stands for its emails: `paid` with its receipt (the
 * confirmation carries it), `invoiced` (legacy `reserved`: Sofie invoices
 * it by hand), or `unpaid` (no email is written for one).
 */
const emailPaymentValidator = v.union(
  v.object({ kind: v.literal("paid"), receipt: receiptValidator }),
  v.object({ kind: v.literal("invoiced") }),
  v.object({ kind: v.literal("unpaid") }),
);

export type EmailPayment = Infer<typeof emailPaymentValidator>;

/**
 * What the confirmation and the admins' notification are written from.
 * `null` for a booking that doesn't exist.
 */
export const bookingEmailContext = internalQuery({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    if (!booking || !course) {
      return null;
    }
    const confirmation = await latestConfirmation(ctx, booking._id);
    const state = booking.state;
    const payment: EmailPayment =
      state.kind === "paid"
        ? { kind: "paid", receipt: state.receipt }
        : { kind: state.kind === "reserved" ? "invoiced" : "unpaid" };
    return {
      accessTokenEncrypted: booking.accessTokenEncrypted,
      booking: {
        amountSek: booking.amountSek,
        details: booking.details,
        locale: booking.locale,
        participant: { contact: booking.participant.contact, name: booking.participant.name },
        reference: booking.reference,
        sessionIds: booking.sessionIds,
      },
      // Without an email there is no confirmation for the admins' notification to wait for.
      confirmationStatus:
        booking.participant.contact.kind === "none"
          ? ("noEmail" as const)
          : notificationConfirmationStatus(confirmation?.state ?? null),
      course: {
        id: course._id,
        kind: course.kind,
        sessions: course.sessions,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      payment,
    };
  },
  returns: v.union(
    v.object({
      accessTokenEncrypted: v.string(),
      booking: v.object({
        amountSek: v.number(),
        details: bookingDetailsValidator,
        locale: supportedLocaleValidator,
        participant: confirmationParticipantValidator,
        reference: v.string(),
        sessionIds: v.array(v.string()),
      }),
      confirmationStatus: v.union(
        v.literal("delivered"),
        v.literal("noEmail"),
        v.literal("pending"),
        v.literal("sent"),
        v.literal("undelivered"),
      ),
      course: v.object({
        id: v.string(),
        kind: courseKindValidator,
        sessions: v.array(courseSessionValidator),
        startDate: v.string(),
        title: localizedValidator,
        venue: courseVenueValidator,
        weeks: v.number(),
      }),
      payment: emailPaymentValidator,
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
 * for a booking with no receipt.
 */
export const receiptEmailContext = internalQuery({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const receipt = booking ? receiptOf(booking.state) : null;
    if (!booking || !receipt) {
      return null;
    }
    return {
      accessTokenEncrypted: booking.accessTokenEncrypted,
      calendar: await bookedCalendar(ctx, booking),
      locale: booking.locale,
      participantName: booking.participant.name,
      receipt,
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
      participantName: v.string(),
      receipt: receiptValidator,
    }),
    v.null(),
  ),
});
