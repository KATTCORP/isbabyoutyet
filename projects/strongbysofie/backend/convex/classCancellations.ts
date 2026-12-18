/**
 * Classes Sofie cancels: one class (a session day on one of its dates, or
 * a single class, the whole course) with a reason, and, if she chooses,
 * an email to everyone booked on it. Each is a `classCancellations` row
 * whose `classCancellation` machine (`classCancellationMachine.ts`) is born
 * `pending`, which she can take back (`undo`) for a short while, then is
 * `cancelled` for good: only then does anything happen. Each email is a booking email of kind
 * `class_cancelled` (`bookingEmailMachine.ts`), tried, retried and followed
 * like every other, and linked to the class in `classCancellationEmails`.
 *
 * The reason is public, once it is cancelled for good: the course's pages,
 * its calendar files, the admins' calendar and the booking pages say it
 * (`cancelledClassesOf`). Her own
 * message is only in the email. Who is booked, and who has paid, is read
 * from the bookings as they are now: refunds are hers to decide.
 */
import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import { CANCEL_MESSAGE_MAX_LENGTH, CANCEL_REASON_MAX_LENGTH, classDates } from "../src/courses";
import type { CancelledClass } from "../src/courses";
import { COURSES_CACHE_TAG } from "../src/cacheTags";
import { stockholmDateTime } from "../src/timeZone";
import type { Doc, Id } from "./_generated/dataModel";
import {
  env,
  internalMutation as rawInternalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";

import { bookingEmailStatusValidator, isRetryable } from "./bookingEmailValidators";
import { bookingStatusValidator } from "./bookingValidators";
import { requestCdnPurge } from "./cdnPurge";
import { classCancellation, undoWindowMs } from "./classCancellationMachine";
import { spotHoldingBookings } from "./courseSpots";
import {
  courseSessionValidator,
  courseVenueValidator,
  localizedValidator,
} from "./courseValidators";
import { queueDelivery, statusOf } from "./emailDeliveries";
import { supportedLocaleValidator } from "./i18n";
import { internalMutation, mutation } from "./machines";

/**
 * How long each email of a class waits after the one before it, at its
 * first attempt. Resend takes a few requests a second; a class's dozen or so
 * emails then go over some seconds, not all in the same instant (a 429
 * that does come is retried like any other).
 */
export const CANCELLATION_EMAIL_SPACING_MS = 700;

/** More cancellations than one course will ever have. */
const MAX_COURSE_CANCELLATIONS = 200;

/** What `cancel` throws, as `ConvexError` data. */
export type ClassCancellationError = {
  code:
    | "CLASS_NOT_FOUND"
    | "CLASS_STARTED"
    | "COURSE_NOT_PUBLIC"
    | "MESSAGE_TOO_LONG"
    | "REASON_INVALID";
};

function throwCancellationError(code: ClassCancellationError["code"]): never {
  const data: ClassCancellationError = { code };
  throw new ConvexError(data);
}

/** Every cancellation of a course, matching its dates or not. */
async function cancellationsOf(ctx: Pick<QueryCtx, "db">, courseId: Id<"courses">) {
  return await ctx.db
    .query("classCancellations")
    .withIndex("by_courseId_and_sessionId_and_date", (q) => q.eq("courseId", courseId))
    .take(MAX_COURSE_CANCELLATIONS);
}

/** Whether `date` is one of the dates of the course's session `sessionId`. */
function isClassOf(
  course: Pick<Doc<"courses">, "sessions" | "startDate" | "weeks">,
  cls: { date: string; sessionId: string },
) {
  const session = course.sessions.find((candidate) => candidate.id === cls.sessionId);
  return (
    session !== undefined &&
    classDates({
      startDate: course.startDate,
      weekday: session.weekday,
      weeks: course.weeks,
    }).includes(cls.date)
  );
}

/**
 * A course's cancelled classes (`PublicCourse.cancelledClasses`), earliest
 * first: only those cancelled for good (not one she may still take back),
 * and still one of its dates, as an edit may have moved them.
 */
export async function cancelledClassesOf(
  ctx: Pick<QueryCtx, "db">,
  course: Doc<"courses">,
): Promise<Array<CancelledClass>> {
  return (await cancellationsOf(ctx, course._id))
    .filter((row) => row.state.kind === "cancelled" && isClassOf(course, row))
    .map((row) => ({
      cancelledAt: row.state.at,
      date: row.date,
      reason: row.state.reason,
      sessionId: row.sessionId,
    }))
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.sessionId.localeCompare(b.sessionId));
}

/**
 * Admins: cancels one class of a course, with a reason (public: the site,
 * the calendars and the booking pages say it), and when `emailParticipants`
 * is set emails everyone booked on that day (`reserved` or `paid`, holding a
 * place on that session day), each in their language, with `message` if
 * she wrote one. Nothing of it happens until the undo window has passed
 * (`pending`, see `classCancellationMachine.ts`); `undo` takes it back until
 * then. Answers its row, and whether it was cancelled already (which
 * changes nothing, and emails nobody again). Throws `Not
 * authenticated` / `Not authorized` for anyone else, and a `ConvexError`
 * `ClassCancellationError` for a class that isn't one of the course's, a
 * course that is a draft or deleted, a class that has started, or a reason
 * or message that doesn't fit.
 */
export const cancel = mutation({
  args: {
    courseId: v.string(),
    date: v.string(),
    emailParticipants: v.boolean(),
    message: v.union(v.string(), v.null()),
    reason: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const courseId = ctx.db.normalizeId("courses", args.courseId);
    const course = courseId ? await ctx.db.get("courses", courseId) : null;
    if (!course || course.deletedAt !== null) {
      throwCancellationError("CLASS_NOT_FOUND");
    }
    if (course.status === "draft") {
      throwCancellationError("COURSE_NOT_PUBLIC");
    }
    const session = course.sessions.find((candidate) => candidate.id === args.sessionId);
    if (!session || !isClassOf(course, args)) {
      throwCancellationError("CLASS_NOT_FOUND");
    }
    // One she took back doesn't count: the class can be cancelled again, as a new row.
    const existing = (
      await ctx.db
        .query("classCancellations")
        .withIndex("by_courseId_and_sessionId_and_date", (q) =>
          q.eq("courseId", course._id).eq("sessionId", args.sessionId).eq("date", args.date),
        )
        .take(MAX_COURSE_CANCELLATIONS)
    ).find((row) => row.state.kind !== "undone");
    if (existing) {
      return { alreadyCancelled: true, cancellationId: existing._id };
    }
    // It must not start before it becomes final: the undo window is still to pass.
    const finalAt = Date.now() + undoWindowMs(env.VERCEL_ENV);
    if (`${args.date}T${session.startTime}` <= stockholmDateTime(finalAt)) {
      throwCancellationError("CLASS_STARTED");
    }
    const reason = args.reason.trim();
    if (reason.length === 0 || reason.length > CANCEL_REASON_MAX_LENGTH) {
      throwCancellationError("REASON_INVALID");
    }
    const message = args.message?.trim() ?? "";
    if (message.length > CANCEL_MESSAGE_MAX_LENGTH) {
      throwCancellationError("MESSAGE_TOO_LONG");
    }
    const created = await classCancellation.create(
      ctx,
      { courseId: course._id, date: args.date, sessionId: args.sessionId },
      {
        emailParticipants: args.emailParticipants,
        message: args.emailParticipants && message.length > 0 ? message : null,
        reason,
        type: "ADMIN_CANCELLED_CLASS",
      },
    );
    console.log("class.cancelled", {
      courseId: course._id,
      date: args.date,
      emailParticipants: args.emailParticipants,
      sessionId: args.sessionId,
    });
    return { alreadyCancelled: false, cancellationId: created.id };
  },
  returns: v.object({
    alreadyCancelled: v.boolean(),
    cancellationId: v.id("classCancellations"),
  }),
});

/** What `undo` answers. */
const undoOutcomeValidator = v.object({
  outcome: v.union(v.literal("already_undone"), v.literal("too_late"), v.literal("undone")),
});

/**
 * Admins: takes back a cancellation still in its undo window
 * (`ADMIN_UNDID_CANCELLATION`): nothing happened, and nothing will. Answers
 * `already_undone` for one taken back already (a second click), and
 * `too_late` for one cancelled for good; neither changes anything. Throws
 * `Not authenticated` / `Not authorized` for anyone else.
 */
export const undo = mutation({
  args: { cancellationId: v.id("classCancellations") },
  handler: async (ctx, args): Promise<Infer<typeof undoOutcomeValidator>> => {
    await requireAdmin(ctx);
    const row = await ctx.db.get("classCancellations", args.cancellationId);
    if (row?.state.kind === "undone") {
      return { outcome: "already_undone" };
    }
    const result = await classCancellation.trySend(ctx, args.cancellationId, {
      type: "ADMIN_UNDID_CANCELLATION",
    });
    console.log("class.cancellation_undone", { undone: result.status === "done" });
    return { outcome: result.status === "done" ? "undone" : "too_late" };
  },
  returns: undoOutcomeValidator,
});

/**
 * The `classCancellation` machine's `purgeCoursePages` job, when a class is
 * cancelled for good: the web app's CDN drops the course's pages and
 * calendar files (`requestCdnPurge`). A nested mutation: the machines'
 * guarded ctx isn't the plain one the CDN's marks are written with.
 */
export const purgeCoursePages = rawInternalMutation({
  args: {},
  handler: async (ctx) => {
    await requestCdnPurge(ctx, [COURSES_CACHE_TAG]);
    return null;
  },
  returns: v.null(),
});

/**
 * The `classCancellation` machine's `emailParticipants` job: one
 * `class_cancelled` email to everyone booked on the class, each to the
 * address on their booking, their first attempts spaced
 * `CANCELLATION_EMAIL_SPACING_MS` apart, when the class is cancelled for
 * good: whoever holds a place then, someone who booked during the undo
 * window too. Nobody is emailed (and `class.cancellation_not_emailed` is
 * logged, with why) when the course was deleted during the window, or an
 * edit left the class off its dates. A nested mutation, in the same transaction as the step: only
 * the machines' internal builder may create an email, and a booking made
 * after it sees the class cancelled.
 */
export const emailParticipants = internalMutation({
  args: {
    cancellationId: v.id("classCancellations"),
    courseId: v.id("courses"),
    date: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    // The course may have changed during the window: no email about a class that isn't
    // one any more (it shows nowhere else either), or of a course she deleted.
    const course = await ctx.db.get("courses", args.courseId);
    const deleted = course === null || course.deletedAt !== null;
    if (deleted || !isClassOf(course, args)) {
      console.warn("class.cancellation_not_emailed", {
        cancellationId: args.cancellationId,
        reason: deleted ? "course_deleted" : "class_gone",
      });
      return null;
    }
    const booked = (await spotHoldingBookings(ctx, args.courseId))
      .filter((booking) => booking.sessionIds.includes(args.sessionId))
      .toSorted((a, b) => a.createdAt - b.createdAt);
    for (const [index, booking] of booked.entries()) {
      const emailId = await queueDelivery(ctx, {
        afterMs: index * CANCELLATION_EMAIL_SPACING_MS,
        bookingId: booking._id,
        kind: "class_cancelled",
        to: booking.participant.email,
      });
      await ctx.db.insert("classCancellationEmails", {
        cancellationId: args.cancellationId,
        emailId,
      });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * What the `class_cancelled` email is written from (`bookingEmail.ts`): the
 * class, the booking it goes to and its course. `null` for an email that
 * isn't one, or whose booking or course is gone.
 */
export const emailContext = internalQuery({
  args: { emailId: v.id("bookingEmails") },
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("classCancellationEmails")
      .withIndex("by_emailId", (q) => q.eq("emailId", args.emailId))
      .first();
    const cancellation = link ? await ctx.db.get("classCancellations", link.cancellationId) : null;
    const email = await ctx.db.get("bookingEmails", args.emailId);
    const booking = email ? await ctx.db.get("bookings", email.bookingId) : null;
    const course = cancellation ? await ctx.db.get("courses", cancellation.courseId) : null;
    if (!cancellation || !booking || !course) {
      return null;
    }
    return {
      accessTokenEncrypted: booking.accessTokenEncrypted,
      booking: {
        locale: booking.locale,
        participant: { name: booking.participant.name },
        sessionIds: booking.sessionIds,
      },
      cancellation: {
        date: cancellation.date,
        message: cancellation.state.message,
        reason: cancellation.state.reason,
        sessionId: cancellation.sessionId,
      },
      course: {
        cancelledClasses: (await cancelledClassesOf(ctx, course)).map((cls) => ({
          date: cls.date,
          sessionId: cls.sessionId,
        })),
        sessions: course.sessions,
        startDate: course.startDate,
        title: course.title,
        venue: course.venue,
        weeks: course.weeks,
      },
    };
  },
  returns: v.union(
    v.object({
      accessTokenEncrypted: v.string(),
      booking: v.object({
        locale: supportedLocaleValidator,
        participant: v.object({ name: v.string() }),
        sessionIds: v.array(v.string()),
      }),
      cancellation: v.object({
        date: v.string(),
        message: v.union(v.string(), v.null()),
        reason: v.string(),
        sessionId: v.string(),
      }),
      course: v.object({
        cancelledClasses: v.array(v.object({ date: v.string(), sessionId: v.string() })),
        sessions: v.array(courseSessionValidator),
        startDate: v.string(),
        title: localizedValidator,
        venue: courseVenueValidator,
        weeks: v.number(),
      }),
    }),
    v.null(),
  ),
});

/** A cancellation's email to one booking, as the admin's class list shows it. */
const cancellationEmailValidator = bookingEmailStatusValidator.omit("kind").extend({
  bookingId: v.id("bookings"),
  id: v.id("bookingEmails"),
  /** Whether "Försök igen" may try it again (`bookings.retryEmail`): never sent for a reason of ours or Resend's. */
  retryable: v.boolean(),
});

/** A cancelled class, as the admin's class list shows it. */
const adminCancellationValidator = v.object({
  /** When it was cancelled, or (pending) when she did it. */
  at: v.number(),
  date: v.string(),
  /** While she may still take it back: when it becomes final. `null` once it is. */
  effectiveAt: v.union(v.number(), v.null()),
  emailParticipants: v.boolean(),
  /** One per person emailed, in the order they were written. */
  emails: v.array(cancellationEmailValidator),
  id: v.id("classCancellations"),
  message: v.union(v.string(), v.null()),
  /** Still one of the course's dates; `false` once an edit moved them (it then shows nowhere else). */
  matches: v.boolean(),
  reason: v.string(),
  sessionId: v.string(),
});

/** Who is booked on a course, as the class list counts and names them per day. */
const classBookingValidator = v.object({
  amountSek: v.number(),
  email: v.string(),
  id: v.id("bookings"),
  locale: supportedLocaleValidator,
  name: v.string(),
  reference: v.string(),
  sessionIds: v.array(v.string()),
  status: bookingStatusValidator,
});

/**
 * Admins: a course's cancelled classes (those she took back left out), each
 * with when it becomes final while she may still take it back, its emails
 * and where they stand, and who holds a place on the course now (unpaid or paid, with the
 * days they chose), for the class list at `/admin/courses/<id>/classes`.
 * `null` for anyone else, or a course that doesn't exist.
 */
export const listForCourse = query({
  args: { courseId: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const courseId = ctx.db.normalizeId("courses", args.courseId);
    const course = courseId ? await ctx.db.get("courses", courseId) : null;
    if (!course) {
      return null;
    }
    // One she took back stays in the table and its history, but not here.
    const live = (await cancellationsOf(ctx, course._id)).filter(
      (row) => row.state.kind !== "undone",
    );
    const cancellations = await Promise.all(
      live.map(async (row) => {
        const links = await ctx.db
          .query("classCancellationEmails")
          .withIndex("by_cancellationId", (q) => q.eq("cancellationId", row._id))
          .take(MAX_COURSE_CANCELLATIONS);
        const emails = await Promise.all(
          links.map(async (link) => {
            const email = await ctx.db.get("bookingEmails", link.emailId);
            if (!email) {
              return [];
            }
            const entry: Infer<typeof cancellationEmailValidator> = {
              ...statusOf(email.state),
              bookingId: email.bookingId,
              id: email._id,
              retryable: isRetryable(email.state),
              to: email.to,
            };
            return [entry];
          }),
        );
        const cancellation: Infer<typeof adminCancellationValidator> = {
          at: row.state.at,
          date: row.date,
          effectiveAt: row.state.kind === "pending" ? row.state.effectiveAt : null,
          emailParticipants: row.state.emailParticipants,
          emails: emails.flat(),
          id: row._id,
          matches: isClassOf(course, row),
          message: row.state.message,
          reason: row.state.reason,
          sessionId: row.sessionId,
        };
        return cancellation;
      }),
    );
    const bookings = (await spotHoldingBookings(ctx, course._id))
      .toSorted((a, b) => a.createdAt - b.createdAt)
      .map((booking): Infer<typeof classBookingValidator> => ({
        amountSek: booking.amountSek,
        email: booking.participant.email,
        id: booking._id,
        locale: booking.locale,
        name: booking.participant.name,
        reference: booking.reference,
        sessionIds: booking.sessionIds,
        status: booking.state.kind === "paid" ? "paid" : "booked",
      }));
    return { bookings, cancellations, undoWindowMs: undoWindowMs(env.VERCEL_ENV) };
  },
  returns: v.union(
    v.object({
      bookings: v.array(classBookingValidator),
      cancellations: v.array(adminCancellationValidator),
      /** How long a cancellation can be taken back here: a class starting sooner can't be cancelled. */
      undoWindowMs: v.number(),
    }),
    v.null(),
  ),
});
