/**
 * Bookings: the public `start` and `byToken`, the admin reads (`listForCourse`, `byReference`,
 * `listAll`, `counts`, and `personalData` for pages from before) and writes (`markPaid`, `cancel`), and the
 * internal steps the emails (`bookingEmail.ts`) run. Nothing is paid online, and nothing public reads
 * a booking back. The backend README's Bookings section describes the flow.
 */
import { RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import type { Infer, PropertyValidators } from "convex/values";
import { hashAccessToken, isAccessToken, newAccessToken } from "../src/accessToken";
import {
  bookingDetailsFromStored,
  BOOKING_REFERENCE_LENGTH,
  bookingReferenceFromBytes,
  participantNamePartsFromStored,
} from "../src/bookings";
import type {
  BookingConfirmation,
  BookingStatus,
  BookingView,
  ConfirmationEmailChange,
  PaymentMethod,
} from "../src/bookings";
import { BOOKING_PROBLEMS, checkBooking, normalizeEmail } from "../src/bookingRules";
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
import {
  buildReceipt,
  formatReceiptNumber,
  MAX_RECEIPT_SEQUENCE,
  receiptYear,
} from "../src/receipts";
import type { StoredReceipt } from "../src/receipts";
import type { StoredSeller } from "../src/seller";
import { COURSES_CACHE_TAG } from "../src/cacheTags";
import { stockholmDate } from "../src/timeZone";
import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { authComponent } from "./auth";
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
  participantInputValidator,
  paymentMethodValidator,
  postalAddressValidator,
  receiptValidator,
  sellerPaymentValidator,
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
  sellerVatValidator,
  weekdayValidator,
} from "./courseValidators";
import { getLiveCourse, listLiveCourses } from "./courses";
import { supportedLocaleValidator } from "./i18n";
import { sealWithDeploymentKey } from "./personalData";
import { getSellerPayment, getStoredSeller } from "./settings";

/**
 * The booking rate limits (`@convex-dev/rate-limiter`, mounted in
 * `convex.config.ts`), token buckets that refill evenly: 3 bookings per
 * email address per 10 minutes (`TOO_MANY_ATTEMPTS`), and 30 site-wide per
 * minute (`BUSY`), and 3 changes of address per booking per hour
 * (`changeConfirmationEmail`). Only a booking that is made takes a token
 * (`bookings.start`); none is ever given back, as no booking is removed.
 */
export const bookingRateLimiter = new RateLimiter(components.rateLimiter, {
  bookingsPerEmail: { capacity: 3, kind: "token bucket", period: 10 * 60_000, rate: 3 },
  bookingsSiteWide: { capacity: 30, kind: "token bucket", period: 60_000, rate: 30 },
  confirmationEmailChanges: { capacity: 3, kind: "token bucket", period: 60 * 60_000, rate: 3 },
});

/**
 * What `bookings.markPaid`, `bookings.letInFree` and `bookings.cancel`
 * throw, as `ConvexError` data, when they can't do what was asked.
 *
 * - `BOOKING_NOT_FOUND`: no booking has that id.
 * - `BOOKING_CANCELLED` (`markPaid`, `letInFree`): a cancelled booking
 *   can't be paid or let in.
 * - `BOOKING_FREE` (`markPaid`, `cancel`): a booking let in for free is
 *   final: it can't be paid or cancelled.
 * - `BOOKING_PAID` (`cancel`): a paid booking can't be cancelled; there are
 *   no refunds or credit receipts yet.
 * - `PAID_ON_INVALID` (`markPaid`): `paidOn` isn't a real `YYYY-MM-DD` date,
 *   or it is after today in Stockholm.
 * - `RECEIPT_NUMBER_INVALID` (`markPaid`): the receipt number typed isn't
 *   a whole number from 1 to `MAX_RECEIPT_SEQUENCE`.
 * - `RECEIPT_NUMBER_TAKEN` (`markPaid`): a receipt already has the number
 *   typed for that year.
 * - `SELLER_MISSING` (`markPaid`): no seller details are saved, so no
 *   receipt can be issued; save them with `settings.saveSeller` first.
 */
export type BookingAdminError = {
  code:
    | "BOOKING_CANCELLED"
    | "BOOKING_FREE"
    | "BOOKING_NOT_FOUND"
    | "BOOKING_PAID"
    | "PAID_ON_INVALID"
    | "RECEIPT_NUMBER_INVALID"
    | "RECEIPT_NUMBER_TAKEN"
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

/** Which rate limits a booking by `email` would break, without taking a token. */
async function rateLimitProblems(
  ctx: Parameters<typeof bookingRateLimiter.check>[0],
  email: string,
) {
  const perEmail = await bookingRateLimiter.check(ctx, "bookingsPerEmail", { key: email });
  const siteWide = await bookingRateLimiter.check(ctx, "bookingsSiteWide");
  const problems: Array<BookingProblem> = [];
  if (!perEmail.ok) {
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

/**
 * After a booking took its places (`freed: false`) or gave them back
 * (`freed: true`): a day that just filled up, or just got a place again,
 * changes what the cached public pages say ("Fullbokad") and which share
 * image they name, so the web app's CDN drops them (`COURSES_CACHE_TAG`).
 * Any other count purges nothing: the pages read places left live.
 */
async function purgeIfDayFilledOrFreed(
  ctx: Pick<QueryCtx, "db"> & Pick<MutationCtx, "runMutation">,
  opts: { booking: { courseId: Id<"courses">; sessionIds: ReadonlyArray<string> }; freed: boolean },
) {
  const course = await getLiveCourse(ctx, opts.booking.courseId);
  const limit = course === null ? null : spotsPerSession(course);
  if (course === null || limit === null || course.status === "draft") {
    return;
  }
  const taken = await spotsTakenBySession(ctx, course);
  const edge = opts.freed ? limit - 1 : limit;
  if (opts.booking.sessionIds.some((id) => (taken.get(id) ?? 0) === edge)) {
    // Nested: a machine builder's `ctx.db` isn't the one `requestCdnPurge` takes.
    await ctx.runMutation(internal.cdnPurge.request, { tags: [COURSES_CACHE_TAG] });
  }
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
 * Books a place, and queues its confirmation. A mutation, so the browser
 * never waits on Resend: it checks the request against the course
 * (`checkBooking`), the rate limits (`bookingRateLimiter`) and the places
 * left on each chosen session day, and makes the booking (`PARTICIPANT_BOOKED`: the
 * booking machine's `reserved`) with its
 * confirmation queued (`emailDeliveries.queueEmail`), all in one
 * transaction, so two people can't take the last place. Its places are
 * held from here on, and the admins hear of it within 15 minutes. The form
 * then goes to the booking's page (`byToken`), which shows the
 * confirmation's progress live until it is delivered, or offers to fix the
 * address if it isn't (`changeConfirmationEmail`).
 *
 * Nothing is paid here: the participant pays Sofie by Swish or bankgiro
 * afterwards, and she marks it paid. Answers
 * `BookingStartResult`: the confirmation the browser shows
 * (`BookingConfirmation`, with the token: the only handle the browser
 * gets), once (nothing public reads a booking afterwards but by its
 * token), or why there is none (`BookingRejection`). A rejection is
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
    const { id: bookingId } = await bookingMachine.create(
      ctx,
      {
        accessTokenEncrypted: await sealWithDeploymentKey(accessToken),
        accessTokenHash: await hashAccessToken(accessToken),
        amountSek: accepted.amountSek,
        courseId: course._id,
        createdAt: now,
        details: accepted.details,
        emails: { confirmationSentAt: null, receiptSentAt: null },
        locale: args.locale,
        participant: {
          email: accepted.participant.email,
          firstName: accepted.participant.firstName,
          lastName: accepted.participant.lastName,
          name: accepted.participant.name,
        },
        reference,
        sessionIds: [...accepted.sessionIds],
        sessionsPerWeek: accepted.sessionsPerWeek,
        updatedAt: now,
      },
      { type: "PARTICIPANT_BOOKED" },
    );
    await purgeIfDayFilledOrFreed(ctx, {
      booking: { courseId: course._id, sessionIds: accepted.sessionIds },
      freed: false,
    });
    await bookingRateLimiter.limit(ctx, "bookingsPerEmail", { key: accepted.participant.email });
    await bookingRateLimiter.limit(ctx, "bookingsSiteWide");
    // Its first attempt is scheduled at once. A nested mutation: a start can't create
    // (the library's rule), and only the machines' internal builder may send EMAIL_REQUESTED.
    await ctx.runMutation(internal.emailDeliveries.queueEmail, {
      bookingId,
      kind: "confirmation",
      to: accepted.participant.email,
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
    return { booking: confirmation, outcome: "booked" };
  },
  returns: v.union(
    v.object({ booking: bookingConfirmationValidator, outcome: v.literal("booked") }),
    bookingRejectedValidator,
  ),
});

/**
 * The participant gives another address on the booking's page, for a
 * confirmation that didn't arrive (or is still being retried). Public: the
 * token is the key, as for `byToken`. Answers `NOT_FOUND` for a token that
 * is nobody's, `NOT_NEEDED` once the confirmation is on its way or
 * delivered, `EMAIL_INVALID` for an address `checkBooking` would refuse,
 * and `TOO_MANY_ATTEMPTS` after three in an hour per booking
 * (`bookingRateLimiter`), and also `NOT_NEEDED` once the booking is
 * confirmed, paid or cancelled. Otherwise it changes the booking's email
 * and sends the booking `PARTICIPANT_CHANGED_EMAIL`, which marks the old confirmation's
 * problem handled (or stops its retries) and sends a new confirmation there (`<bookingId>:confirmation:<n>` as its
 * idempotency key), which the page follows live. Logged by reference,
 * never an address.
 */
export const changeConfirmationEmail = machineMutation({
  args: { email: v.string(), token: v.string() },
  handler: async (ctx, args): Promise<ConfirmationEmailChange> => {
    const booking = await bookingOfToken(ctx, args.token);
    if (!booking) {
      return { outcome: "rejected", problem: "NOT_FOUND" };
    }
    const latest = await latestConfirmation(ctx, booking._id);
    if (!canChangeEmail(booking.state, latest)) {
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
      participant: { ...booking.participant, email },
      updatedAt: Date.now(),
    });
    // A new confirmation to `email`, and the one before replaced (the machine's `changeEmail`).
    await bookingMachine.send(ctx, booking._id, { to: email, type: "PARTICIPANT_CHANGED_EMAIL" });
    console.log("booking.confirmation_email_changed", { reference: booking.reference });
    return { outcome: "changed" };
  },
  returns: v.union(
    v.object({ outcome: v.literal("changed") }),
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
 * A booking's status as the admin pages show it: `booked` while it holds
 * its places unpaid (`reserved`), then `paid`, `free` or `cancelled`.
 */
function adminStatus(state: BookingState): BookingStatus {
  return state.kind === "reserved" ? "booked" : state.kind;
}

/** Who let a booking in for free and when: the `free` state's, `null` for any other. */
function letInFreeOf(state: BookingState) {
  return state.kind === "free" ? { at: state.at, byName: state.byName } : null;
}

/** `letInFreeOf`. */
const letInFreeValidator = v.union(v.object({ at: v.number(), byName: v.string() }), v.null());

/** A booking's receipt: the `paid` state's, `null` before. */
function receiptOf(state: BookingState) {
  return state.kind === "paid" ? state.receipt : null;
}

/**
 * Whether the participant may give another address, as the page offers it
 * (`byToken`'s `canChangeEmail`) and `changeConfirmationEmail` allows it:
 * not paid or cancelled, and its latest confirmation refused or not arrived
 * for its address (a bounce after it was delivered too). A booking from before
 * confirmations were rows has none to fix.
 */
function canChangeEmail(state: BookingState, latest: Doc<"bookingEmails"> | null) {
  if (state.kind !== "reserved" || latest === null) {
    return false;
  }
  // Only when the address was the trouble: every such state takes `REPLACED`
  // (`bookingMachine.ts`), and one still being tried or merely delayed isn't the address's.
  return confirmationPhase(latest.state) === "undelivered";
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
  /** Whether the page offers to fix the address (`canChangeEmail`). */
  canChangeEmail: v.boolean(),
  confirmation: v.union(
    v.literal("accepted"),
    v.literal("delivered"),
    v.literal("held"),
    v.literal("retrying"),
    v.literal("sending"),
    v.literal("sent"),
    v.literal("undelivered"),
    v.literal("unknown"),
  ),
  paidOn: v.union(v.string(), v.null()),
  payment: v.union(paymentInstructionsValidator, v.null()),
  receiptNumber: v.union(v.string(), v.null()),
  status: v.union(
    v.literal("cancelled"),
    v.literal("confirmed"),
    v.literal("free"),
    v.literal("paid"),
    v.literal("reserved"),
  ),
});

/**
 * The booking whose page `token` opens (`/booking/<token>`), as that page
 * shows it, live: what was booked and whether it is booked, paid (with the
 * receipt number and the day) or cancelled, and while it is booked how to
 * pay for it when Sofie has saved a bankgiro or Swish number. No sign-in:
 * the token is the key. It is hashed and looked up by the hash; `null` for anything that
 * isn't a booking's token.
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
    // A booking from before confirmations were rows: nothing is known of its email, not "delivered".
    const confirmation = latest ? confirmationPhase(latest.state) : "unknown";
    const state = booking.state;
    const receipt = receiptOf(state);
    const payment =
      adminStatus(state) === "booked"
        ? paymentInstructions({
            amountSek: booking.amountSek,
            bookedOn: stockholmDate(booking.createdAt),
            payment: await getSellerPayment(ctx),
            reference: booking.reference,
          })
        : null;
    return {
      amountSek: booking.amountSek,
      canChangeEmail: canChangeEmail(state, latest),
      confirmation,
      course: {
        id: course._id,
        kind: course.kind,
        slug: course.slug,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      paidOn: receipt?.payment.paidOn ?? null,
      participant: { email: booking.participant.email, name: booking.participant.name },
      payment,
      receiptNumber: receipt?.number ?? null,
      reference: booking.reference,
      sessions: booking.sessionIds.flatMap(
        (id) => course.sessions.find((session) => session.id === id) ?? [],
      ),
      sessionsPerWeek: booking.sessionsPerWeek,
      // "Du är bokad!" once its confirmation arrived; until then reserved.
      status: state.kind === "reserved" && confirmation === "delivered" ? "confirmed" : state.kind,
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

/** A booking as admins see it in `listForCourse` and `byReference`. */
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
  /** When an admin let it in for free, and who (their account's name); `null` unless `free`. */
  letInFree: letInFreeValidator,
  locale: supportedLocaleValidator,
  /** `YYYY-MM-DD`, the day the money arrived; `null` unless `paid`. */
  paidOn: v.union(v.string(), v.null()),
  participant: v.object({
    /**
     * Always empty: no address is asked for any more. An admin page loaded
     * before that reads `address.street`, `.postalCode` and `.city`, and
     * throws without them.
     *
     * @todo Remove once no admin page from before can be open (README, Schema changes).
     */
    address: postalAddressValidator,
    email: v.string(),
    ...namePartsValidator.fields,
    /** The full name, "First Last". */
    name: v.string(),
    /**
     * Always `null`: no personnummer is kept. An admin page loaded before
     * that reads `null` as "can't be read", and throws without it.
     *
     * @todo Remove once no admin page from before can be open (README, Schema changes).
     */
    personalNumber: v.null(),
  }),
  /** `null` unless `paid`. */
  paymentMethod: v.union(paymentMethodValidator, v.null()),
  /** When the receipt email went out; `null` if it hasn't. */
  receiptEmailedAt: v.union(v.number(), v.null()),
  /** The receipt's number, e.g. `2027-001`; `null` unless `paid`. */
  receiptNumber: v.union(v.string(), v.null()),
  reference: v.string(),
  sessionIds: v.array(v.string()),
  sessionsPerWeek: v.number(),
  status: bookingStatusValidator,
  updatedAt: v.number(),
});

/** A booking with everything an admin sees of it, and where each of its emails stands. */
async function adminBooking(
  ctx: QueryCtx,
  booking: Doc<"bookings">,
): Promise<Infer<typeof adminBookingValidator>> {
  const receipt = receiptOf(booking.state);
  return {
    amountSek: booking.amountSek,
    confirmationEmailedAt: booking.emails.confirmationSentAt,
    createdAt: booking.createdAt,
    details: bookingDetailsFromStored(booking.details),
    emails: await bookingEmailStatuses(ctx, booking._id),
    id: booking._id,
    letInFree: letInFreeOf(booking.state),
    locale: booking.locale,
    paidOn: receipt?.payment.paidOn ?? null,
    participant: {
      address: { city: "", postalCode: "", street: "" },
      email: booking.participant.email,
      ...participantNamePartsFromStored(booking.participant),
      name: booking.participant.name,
      personalNumber: null,
    },
    paymentMethod: receipt?.payment.method ?? null,
    receiptEmailedAt: booking.emails.receiptSentAt,
    receiptNumber: receipt?.number ?? null,
    reference: booking.reference,
    sessionIds: booking.sessionIds,
    sessionsPerWeek: booking.sessionsPerWeek,
    status: adminStatus(booking.state),
    updatedAt: booking.updatedAt,
  };
}

/**
 * Admins: every booking of a course, any status, newest first. `null` for
 * anyone else, and `[]` for an unknown course id.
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
    return await Promise.all(bookings.map(async (booking) => await adminBooking(ctx, booking)));
  },
  returns: v.union(v.array(adminBookingValidator), v.null()),
});

/** What a booking is for, on the admin pages that aren't about one course. */
const bookedCourseValidator = v.object({
  /** The course it is for, as it is now. A deleted course keeps its bookings. */
  course: v.object({
    deleted: v.boolean(),
    id: v.id("courses"),
    kind: courseKindValidator,
    startDate: v.string(),
    title: localizedValidator,
    weeks: v.number(),
  }),
  /** The session days booked, in the order chosen; one the course no longer has is left out. */
  sessions: v.array(courseSessionValidator),
});

function bookedCourse(
  booking: Doc<"bookings">,
  course: Doc<"courses">,
): Infer<typeof bookedCourseValidator> {
  return {
    course: {
      deleted: course.deletedAt !== null,
      id: course._id,
      kind: course.kind,
      startDate: course.startDate,
      title: course.title,
      weeks: course.weeks,
    },
    sessions: booking.sessionIds.flatMap(
      (id) => course.sessions.find((session) => session.id === id) ?? [],
    ),
  };
}

/**
 * Admins: one booking, by the reference in its page's address
 * (`/admin/bookings/<reference>`): everything `listForCourse` has, with its
 * course, also when that is deleted. `null` for an unknown reference and for
 * anyone who isn't an admin.
 */
export const byReference = query({
  args: { reference: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const booking = await ctx.db
      .query("bookings")
      .withIndex("by_reference", (q) => q.eq("reference", args.reference))
      .unique();
    // Courses are only ever soft-deleted, so a booking's course row exists.
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    if (!booking || !course) {
      return null;
    }
    return { ...(await adminBooking(ctx, booking)), ...bookedCourse(booking, course) };
  },
  returns: v.union(adminBookingValidator.extend(bookedCourseValidator.fields), v.null()),
});

/** More bookings than Sofie will have for years; the lists across courses stop here. */
export const MAX_LISTED_BOOKINGS = 1000;

/**
 * A booking in the lists across courses (`listAll`): who booked what, and
 * where the payment stands.
 */
const bookingSummaryValidator = v.object({
  amountSek: v.number(),
  ...bookedCourseValidator.fields,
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
  status: bookingStatusValidator,
});

/**
 * Admins: every booking of every course, any status, newest first, each
 * with its course and the days booked: what the bookings and customers
 * pages and the overview list. `null` for anyone else.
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
          ...bookedCourse(booking, course),
          createdAt: booking.createdAt,
          id: booking._id,
          paidOn: receipt?.payment.paidOn ?? null,
          participant: {
            email: booking.participant.email,
            ...participantNamePartsFromStored(booking.participant),
            name: booking.participant.name,
          },
          paymentMethod: receipt?.payment.method ?? null,
          receiptNumber: receipt?.number ?? null,
          reference: booking.reference,
          status: adminStatus(booking.state),
        },
      ];
    });
  },
  returns: v.union(v.array(bookingSummaryValidator), v.null()),
});

/**
 * Admins: always `[]`, and `null` for anyone else. It answered the
 * addresses an export of `listAll` needed; no address is kept any more. An
 * admin page loaded before that still calls it for a CSV, which gives a
 * booking it doesn't cover empty cells.
 *
 * @todo Remove once no admin page from before can be open (README, Schema changes).
 */
export const personalData = query({
  args: { bookingIds: v.array(v.id("bookings")) },
  handler: async (ctx) => ((await isAdminCaller(ctx)) ? [] : null),
  returns: v.union(
    v.array(v.object({ address: postalAddressValidator, id: v.id("bookings") })),
    v.null(),
  ),
});

/**
 * Admins: for every live course, how many bookings are `booked` (not
 * paid yet) and how many are `paid`, and the places left on each of its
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
          booked: held.filter((booking) => adminStatus(booking.state) === "booked").length,
          courseId: course._id,
          free: held.filter((booking) => booking.state.kind === "free").length,
          paid: held.filter((booking) => booking.state.kind === "paid").length,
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
        free: v.number(),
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
 * booking's page still shows its status. Throws `Not authenticated` / `Not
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
 * A number of `year`'s receipt series, e.g. `2027-001`: `chosen` when the
 * admin typed one, else the series' next. A number some receipt already has
 * throws `RECEIPT_NUMBER_TAKEN`. The series then carries on after it, never
 * going back. The check, the bump and the booking's patch are one
 * transaction, so two receipts never get the same number.
 */
async function takeReceiptNumber(
  ctx: MutationCtx,
  series: { chosen: number | null; year: number },
) {
  const { year } = series;
  const counter = await ctx.db
    .query("receiptCounters")
    .withIndex("by_year", (q) => q.eq("year", year))
    .unique();
  const sequence = series.chosen ?? counter?.next ?? 1;
  const number = formatReceiptNumber({ sequence, year });
  const holder = await ctx.db
    .query("bookings")
    .withIndex("by_state_receipt_number", (q) => q.eq("state.receipt.number", number))
    .first();
  if (holder) {
    return throwAdminError("RECEIPT_NUMBER_TAKEN");
  }
  const next = Math.max(counter?.next ?? 1, sequence + 1);
  if (counter) {
    await ctx.db.patch("receiptCounters", counter._id, { next });
  } else {
    await ctx.db.insert("receiptCounters", { next, year });
  }
  return number;
}

/**
 * Admins: each year's receipt series, `next` being the number its next
 * receipt gets unless the admin types another; a year without one starts
 * at 1. `null` for anyone else.
 */
export const receiptCounters = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const counters = await ctx.db.query("receiptCounters").collect();
    return counters.map((counter) => ({ next: counter.next, year: counter.year }));
  },
  returns: v.union(v.array(v.object({ next: v.number(), year: v.number() })), v.null()),
});

/** A booking being paid, and what its receipt copies. */
export type ReceiptIssue = {
  readonly booking: Pick<
    Doc<"bookings">,
    "amountSek" | "participant" | "reference" | "sessionIds" | "sessionsPerWeek"
  >;
  readonly course: Doc<"courses">;
  readonly issuedAt: number;
  readonly payment: { readonly method: PaymentMethod; readonly paidOn: string };
  /** The place in the year's series the admin typed; `null` takes the next. */
  readonly receiptSequence: number | null;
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
    number: await takeReceiptNumber(ctx, {
      chosen: issue.receiptSequence,
      year: receiptYear(issue.payment.paidOn),
    }),
    payment: issue.payment,
    seller: issue.seller,
    sessionIds: issue.booking.sessionIds,
    sessionsPerWeek: issue.booking.sessionsPerWeek,
  });
}

/**
 * `markPaid`'s receipt (`issueReceipt`): from the booking, its course and
 * the seller as they are now. `markPaid` has checked all three are there.
 */
export const issueBookingReceipt = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    issuedAt: v.number(),
    payment: v.object({ method: paymentMethodValidator, paidOn: v.string() }),
    receiptSequence: v.union(v.number(), v.null()),
  },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    const seller = await getStoredSeller(ctx);
    if (!booking || !course || !seller) {
      // Courses are only ever soft-deleted, so a booking's course row exists.
      throw new Error("markPaid checks the booking, its course and the seller first");
    }
    return await issueReceipt(ctx, {
      booking,
      course,
      issuedAt: args.issuedAt,
      payment: args.payment,
      receiptSequence: args.receiptSequence,
      seller,
    });
  },
  returns: receiptValidator,
});

/**
 * Admins: the money for a booking has arrived. `paidOn` is the day it did
 * (`YYYY-MM-DD`, not after today in Stockholm) and `method` how. Issues the
 * receipt (number `receiptSequence` of the series of `paidOn`'s year, which
 * no receipt may have yet, or the series' next for `null`), stores its
 * fixed copy in the booking's `paid` state (`ADMIN_MARKED_PAID`, whose step
 * queues the receipt email), all in one transaction.
 *
 * Marking a paid booking again changes nothing and answers its receipt
 * number with `alreadyPaid: true`. Throws `Not authenticated` / `Not
 * authorized` for anyone who isn't an admin, and a `ConvexError`
 * `BookingAdminError` (`BOOKING_NOT_FOUND`, `BOOKING_CANCELLED`,
 * `BOOKING_FREE`, `PAID_ON_INVALID`, `RECEIPT_NUMBER_INVALID`, `RECEIPT_NUMBER_TAKEN`,
 * `SELLER_MISSING`) otherwise.
 */
export const markPaid = machineMutation({
  args: {
    bookingId: v.id("bookings"),
    method: paymentMethodValidator,
    paidOn: v.string(),
    receiptSequence: v.union(v.number(), v.null()),
  },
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
    if (booking.state.kind === "free") {
      return throwAdminError("BOOKING_FREE");
    }
    const now = Date.now();
    if (!isIsoDate(args.paidOn) || args.paidOn > stockholmDate(now)) {
      return throwAdminError("PAID_ON_INVALID");
    }
    const chosen = args.receiptSequence;
    if (
      chosen !== null &&
      (!Number.isInteger(chosen) || chosen < 1 || chosen > MAX_RECEIPT_SEQUENCE)
    ) {
      return throwAdminError("RECEIPT_NUMBER_INVALID");
    }
    const seller = await getStoredSeller(ctx);
    if (!seller) {
      return throwAdminError("SELLER_MISSING");
    }
    // A nested mutation: the receipt counter is written with Convex's own ctx, as the seed's is.
    const receipt: StoredReceipt = await ctx.runMutation(internal.bookings.issueBookingReceipt, {
      bookingId: booking._id,
      issuedAt: now,
      payment: { method: args.method, paidOn: args.paidOn },
      receiptSequence: chosen,
    });
    // The receipt's email is queued by the machine (`markPaid` creates it).
    await bookingMachine.send(ctx, booking._id, { receipt, type: "ADMIN_MARKED_PAID" });
    await ctx.db.patch("bookings", booking._id, { updatedAt: now });
    return { alreadyPaid: false, receiptNumber: receipt.number };
  },
  returns: v.object({ alreadyPaid: v.boolean(), receiptNumber: v.string() }),
});

/**
 * Admins: let the participant in for free ("Släpp in gratis"). The booking
 * keeps its places and is final, like a paid one, but nothing was sold, so
 * it gets no receipt and takes no receipt number: `ADMIN_LET_IN_FREE`
 * stores when and who (the admin's account name), and its step queues an
 * email saying it's free (`free`). No seller details are needed.
 *
 * A booking already let in, or already paid, changes nothing and answers
 * so (`already`). Throws `Not authenticated` / `Not authorized` for anyone
 * who isn't an admin, and a `ConvexError` `BookingAdminError`
 * (`BOOKING_NOT_FOUND`, `BOOKING_CANCELLED`) otherwise.
 */
export const letInFree = machineMutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const booking = await ctx.db.get("bookings", args.bookingId);
    if (!booking) {
      return throwAdminError("BOOKING_NOT_FOUND");
    }
    if (booking.state.kind === "free" || booking.state.kind === "paid") {
      return { already: booking.state.kind };
    }
    if (booking.state.kind === "cancelled") {
      return throwAdminError("BOOKING_CANCELLED");
    }
    // The admin's own account: `requireAdmin` checked it is signed in.
    const user = await authComponent.getAuthUser(ctx);
    await bookingMachine.send(ctx, booking._id, {
      byName: user.name,
      type: "ADMIN_LET_IN_FREE",
    });
    await ctx.db.patch("bookings", booking._id, { updatedAt: Date.now() });
    return { already: null };
  },
  returns: v.object({
    already: v.union(v.literal("free"), v.literal("paid"), v.null()),
  }),
});

/**
 * Admins: cancel a booking that isn't paid or let in free, which frees its
 * places. Cancelling a cancelled booking changes nothing. Throws `Not
 * authenticated` / `Not authorized` for anyone who isn't an admin, and a
 * `ConvexError` `BookingAdminError`: `BOOKING_NOT_FOUND`, `BOOKING_PAID`
 * for a paid booking (no refunds or credit receipts yet), or `BOOKING_FREE`.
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
    if (booking.state.kind === "free") {
      return throwAdminError("BOOKING_FREE");
    }
    if (booking.state.kind !== "cancelled") {
      await bookingMachine.send(ctx, booking._id, { type: "ADMIN_CANCELLED" });
      await ctx.db.patch("bookings", booking._id, { updatedAt: Date.now() });
      await purgeIfDayFilledOrFreed(ctx, { booking, freed: true });
    }
    return null;
  },
  returns: v.null(),
});

// ---------------------------------------------------------------------------
// Internal steps for `bookingEmail.ts`. They hand the actions only what an
// email prints.

const emailParticipantValidator = v.object({ email: v.string(), name: v.string() });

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
      confirmationStatus: notificationConfirmationStatus(confirmation?.state ?? null),
      course: {
        id: course._id,
        kind: course.kind,
        sessions: course.sessions,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
      payment: await getSellerPayment(ctx),
      // As the course pages say it now (`courses.priceVat`): the price includes it or not.
      vat: (await getStoredSeller(ctx))?.vat ?? null,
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
      confirmationStatus: v.union(
        v.literal("delivered"),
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
      payment: v.union(sellerPaymentValidator, v.null()),
      vat: v.union(sellerVatValidator, v.null()),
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
      participant: { email: booking.participant.email, name: booking.participant.name },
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
      participant: emailParticipantValidator,
      receipt: receiptValidator,
    }),
    v.null(),
  ),
});

/**
 * What the "you're in for free" email is written from: the booking's days,
 * course and link. `null` for a booking that wasn't let in free.
 */
export const freeEmailContext = internalQuery({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const course = booking ? await ctx.db.get("courses", booking.courseId) : null;
    if (!booking || !course || booking.state.kind !== "free") {
      return null;
    }
    return {
      accessTokenEncrypted: booking.accessTokenEncrypted,
      calendar: await bookedCalendar(ctx, booking),
      course: {
        sessions: course.sessions,
        startDate: course.startDate,
        title: course.title,
        weeks: course.weeks,
      },
      locale: booking.locale,
      participant: { email: booking.participant.email, name: booking.participant.name },
      reference: booking.reference,
      sessionIds: booking.sessionIds,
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
      course: v.object({
        sessions: v.array(courseSessionValidator),
        startDate: v.string(),
        title: localizedValidator,
        weeks: v.number(),
      }),
      locale: supportedLocaleValidator,
      participant: emailParticipantValidator,
      reference: v.string(),
      sessionIds: v.array(v.string()),
    }),
    v.null(),
  ),
});
