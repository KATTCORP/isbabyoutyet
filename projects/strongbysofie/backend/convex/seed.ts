/**
 * Demo data for local backends and Vercel previews: courses, seller details,
 * bookings and an admin to sign in as. `pnpm setup-dev` / `pnpm seed` run
 * these locally and `configureVercel.ts` runs them on every preview deploy.
 * Each is safe to run again. Production is never seeded, and each refuses
 * to run there.
 */
import { v } from "convex/values";
import { hashAccessToken, newAccessToken } from "../src/accessToken";
import { fullName } from "../src/bookings";
import {
  DEMO_BOOKINGS,
  DEMO_CANCELLED_CLASS,
  DEMO_CONFIRMATION_TROUBLE,
  DEMO_COURSES,
  DEMO_SELLER,
} from "../src/demoData";
import type { DemoBooking, DemoConfirmationTrouble } from "../src/demoData";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { components } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { env, internalMutation } from "./_generated/server";
import { setAdminForUser } from "./admins";
import { createAuth } from "./auth";
import type { BookingEmailState } from "./bookingEmailValidators";
import type { BookingState } from "./bookingValidators";
import { ensureCalendarFeedToken } from "./calendarFeed";
import { issueReceipt } from "./bookings";
import { insertCourse } from "./courses";
import { spotHoldingBookings } from "./courseSpots";
import { sealWithDeploymentKey } from "./personalData";
import { ensureUserProfileForAuthUser } from "./profileBootstrap";
import { getStoredSeller, saveCheckedSeller } from "./settings";

/** Demo data, a known password among it, must never reach production. */
function refuseOnProduction() {
  if (env.VERCEL_ENV === "production") {
    throw new Error("Production is never seeded");
  }
}

/**
 * Fills an empty `courses` table with `DEMO_COURSES` (the placeholder
 * courses and a single class), so a fresh local or preview backend has
 * something to show. Does nothing once any course exists (deleted ones
 * included), so it is safe to run on every deploy.
 */
export const seedPlaceholderCourses = internalMutation({
  args: {},
  handler: async (ctx) => {
    refuseOnProduction();
    const existing = await ctx.db.query("courses").first();
    if (existing) {
      return { inserted: 0 };
    }
    for (const course of DEMO_COURSES) {
      await insertCourse(ctx, {
        ...course,
        prices: [...course.prices],
        sessions: [...course.sessions],
      });
    }
    return { inserted: DEMO_COURSES.length };
  },
  returns: v.object({ inserted: v.number() }),
});

/** Midday in Sweden on `isoDate`, as the moment a demo booking was made or paid. */
function middayOn(isoDate: string) {
  return Date.parse(`${isoDate}T11:00:00Z`);
}

function asciiSlug(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replaceAll(/[^a-z ]/g, "")
    .replaceAll(" ", ".");
}

/** Letters a booking reference may hold (no I or O). */
const DEMO_REFERENCE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

/** A demo booking, where it comes in `DEMO_BOOKINGS`, and the course it is for. */
type DemoInsert = {
  readonly course: Doc<"courses">;
  readonly demo: DemoBooking;
  readonly index: number;
};

/** One of a demo booking's emails. */
type DemoDelivery = {
  readonly bookingId: Id<"bookings">;
  readonly kind: Doc<"bookingEmails">["kind"];
  readonly sentAt: number;
  readonly to: string;
  readonly trouble: DemoConfirmationTrouble | undefined;
};

/** Where a demo email stands, as its attempts and Resend's webhooks would have left it. */
function demoEmailState(delivery: DemoDelivery): BookingEmailState {
  const at = delivery.sentAt + 4000;
  const trouble = delivery.trouble;
  if (trouble?.status === "retrying") {
    return {
      at,
      attempts: trouble.attempts,
      kind: "retrying",
      lastProblem: trouble.problem ?? "",
      // Never: a seeded email is never sent, so its `RETRY_DUE` timer never fires.
      nextAt: Number.MAX_SAFE_INTEGER,
    };
  }
  // Made up: no webhook will ever name them.
  const resendId = `seed-${delivery.bookingId}-${delivery.kind}`;
  const attempts = trouble?.attempts ?? 1;
  if (trouble?.status === "bounced") {
    return { at, attempts, handledAt: null, kind: "bounced", problem: trouble.problem, resendId };
  }
  return { at, attempts, kind: trouble?.status ?? "delivered", resendId };
}

/** One step in a demo row's history: event, from, to, and who sent it. */
type DemoStep = readonly [event: string, from: string, to: string, by: string];

/**
 * Writes the steps a demo row would have taken into its history in the
 * `stateMachines` component, so the admin's activity log ("Avancerat →
 * Aktivitet") and its diagrams have a path to show. They are written now,
 * so they carry the seed's time, not the booking's.
 */
async function recordDemoHistory(
  ctx: MutationCtx,
  row: {
    readonly machine: string;
    readonly steps: ReadonlyArray<DemoStep>;
    readonly subject: string;
  },
) {
  await ctx.runMutation(components.stateMachines.lib.record, {
    facts: row.steps.map(([event, from, to, by]) => ({
      by,
      event,
      from,
      kind: "step" as const,
      machine: row.machine,
      reasons: [],
      subject: row.subject,
      to,
    })),
  });
}

/** The steps a demo email took to the state `demoEmailState` gives it. */
function demoEmailSteps(delivery: DemoDelivery, state: BookingEmailState): Array<DemoStep> {
  const born = (
    {
      class_cancelled: ["EMAIL_REQUESTED", "start", "sending", "server"],
      confirmation: ["EMAIL_REQUESTED", "start", "sending", "server"],
      notification: ["EMAIL_REQUESTED", "start", "sending", "server"],
      receipt: ["RECEIPT_REQUESTED", "start", "sending", `booking:${delivery.bookingId}`],
    } as const satisfies Record<DemoDelivery["kind"], DemoStep>
  )[delivery.kind];
  if (state.kind === "retrying") {
    const tries = Array.from({ length: state.attempts - 1 }, (): Array<DemoStep> => [
      ["SEND_ATTEMPT_FAILED", "sending", "retrying", "server"],
      ["RETRY_DUE", "retrying", "sending", "timer"],
    ]).flat();
    return [born, ...tries, ["SEND_ATTEMPT_FAILED", "sending", "retrying", "server"]];
  }
  const accepted: Array<DemoStep> = [born, ["ACCEPTED", "sending", "accepted", "server"]];
  if (state.kind === "bounced") {
    return [...accepted, ["BOUNCED", "accepted", "bounced", "server"]];
  }
  if (state.kind === "delivery_delayed") {
    return [...accepted, ["DELIVERY_DELAYED", "accepted", "delivery_delayed", "server"]];
  }
  return [...accepted, ["DELIVERED", "accepted", "delivered", "server"]];
}

/**
 * A demo email as Resend's webhooks would have left it, a few seconds after
 * it was sent. Written straight into its state, round the `bookingEmail`
 * machine, as a seed may (nothing was sent), with the history those steps
 * would have left (`recordDemoHistory`). Answers its id.
 */
async function insertDemoDelivery(ctx: MutationCtx, delivery: DemoDelivery) {
  const state = demoEmailState(delivery);
  const id = await ctx.db.insert("bookingEmails", {
    bookingId: delivery.bookingId,
    kind: delivery.kind,
    state,
    to: delivery.to,
  });
  await recordDemoHistory(ctx, {
    machine: "bookingEmail",
    steps: demoEmailSteps(delivery, state),
    subject: id,
  });
  return id;
}

/** The steps a demo booking's own machine took to its state. */
function demoBookingSteps(kind: BookingState["kind"]): Array<DemoStep> {
  const booked: DemoStep = ["PARTICIPANT_BOOKED", "start", "reserved", "participant"];
  if (kind === "paid") {
    return [booked, ["ADMIN_MARKED_PAID", "reserved", "paid", "admin"]];
  }
  if (kind === "cancelled") {
    return [booked, ["ADMIN_CANCELLED", "reserved", "cancelled", "admin"]];
  }
  return [booked];
}

/**
 * The steps a demo booking's admin notice took to `sent`: told by its
 * confirmation `confirmationId` once it settled (delivered or bounced), or
 * by its 15-minute timer while it was delayed or retried.
 */
function demoNoticeSteps(
  confirmationId: string,
  trouble: DemoConfirmationTrouble | undefined,
): Array<DemoStep> {
  const settled = trouble === undefined || trouble.status === "bounced";
  return [
    ["PARTICIPANT_BOOKED", "start", "pending", "participant"],
    settled
      ? ["CONFIRMATION_SETTLED", "pending", "sent", `bookingEmail:${confirmationId}`]
      : ["SETTLE_DEADLINE_PASSED", "pending", "sent", "timer"],
  ];
}

/** A demo booking's history on both its machines (`demoBookingSteps`, `demoNoticeSteps`). */
async function recordDemoBookingHistory(
  ctx: MutationCtx,
  row: {
    readonly bookingId: string;
    readonly confirmationId: string;
    readonly kind: BookingState["kind"];
    readonly trouble: DemoConfirmationTrouble | undefined;
  },
) {
  await recordDemoHistory(ctx, {
    machine: "booking",
    steps: demoBookingSteps(row.kind),
    subject: row.bookingId,
  });
  await recordDemoHistory(ctx, {
    machine: "adminNotice",
    steps: demoNoticeSteps(row.confirmationId, row.trouble),
    subject: row.bookingId,
  });
}

/**
 * Inserts one demo booking as `start`, `markPaid` and `cancel` would have
 * left it, without sending anything: the price from the course, the
 * personnummer sealed, a receipt from the real number series when paid,
 * and its emails as delivered (or not, `DEMO_CONFIRMATION_TROUBLE`).
 */
async function insertDemoBooking(ctx: MutationCtx, insert: DemoInsert) {
  const { course, demo, index } = insert;
  const sessionsPerWeek = demo.sessionIds.length;
  const price = course.prices.find((candidate) => candidate.sessionsPerWeek === sessionsPerWeek);
  const seller = await getStoredSeller(ctx);
  if (!price || !seller) {
    throw new Error(`Demo booking ${index} has no price or no seller to be made with`);
  }
  const createdAt = middayOn(demo.bookedOn);
  // Before it is paid (`bookingMachine.ts`): reserved, or cancelled.
  const state: BookingState =
    demo.state.kind === "cancelled"
      ? { at: createdAt, kind: "cancelled" }
      : { kind: "reserved", since: createdAt };
  // Its own page works like a real booking's; the token is only in the (unsent) emails.
  const accessToken = newAccessToken();
  const booking = {
    accessTokenEncrypted: await sealWithDeploymentKey(accessToken),
    accessTokenHash: await hashAccessToken(accessToken),
    amountSek: price.amountSek,
    courseId: course._id,
    createdAt,
    details: demo.details,
    emails: {
      // One still being retried hasn't gone out: its page says the place is reserved, with the progress.
      confirmationSentAt:
        DEMO_CONFIRMATION_TROUBLE.get(index)?.status === "retrying" ? null : createdAt,
      receiptSentAt: null,
    },
    locale: demo.locale,
    participant: {
      address: { city: "Malmö", postalCode: "211 00", street: `Exempelgatan ${index + 2}` },
      email: `${asciiSlug(fullName(demo))}@example.com`,
      firstName: demo.firstName,
      lastName: demo.lastName,
      name: fullName(demo),
      personalNumberEncrypted: await sealWithDeploymentKey(demo.personalNumber),
    },
    reference:
      `SBSDEM${DEMO_REFERENCE_LETTERS.charAt(index % DEMO_REFERENCE_LETTERS.length)}${String(index).padStart(2, "2")}`.padEnd(
        11,
        "2",
      ),
    sessionIds: [...demo.sessionIds],
    sessionsPerWeek,
    state,
    // The admins heard of every demo booking long ago.
    adminNoticeState: { at: createdAt, kind: "sent" },
    updatedAt: createdAt,
  } satisfies Omit<Doc<"bookings">, "_creationTime" | "_id">;
  const confirmation = {
    kind: "confirmation",
    sentAt: createdAt,
    to: booking.participant.email,
    trouble: DEMO_CONFIRMATION_TROUBLE.get(index),
  } as const satisfies Omit<DemoDelivery, "bookingId">;
  if (demo.state.kind !== "paid") {
    const bookingId = await ctx.db.insert("bookings", booking);
    const confirmationId = await insertDemoDelivery(ctx, { ...confirmation, bookingId });
    await recordDemoBookingHistory(ctx, {
      bookingId,
      confirmationId,
      kind: state.kind,
      trouble: confirmation.trouble,
    });
    return;
  }
  const issuedAt = middayOn(demo.state.paidOn);
  const receipt = await issueReceipt(ctx, {
    booking,
    course,
    issuedAt,
    payment: { method: demo.state.method, paidOn: demo.state.paidOn },
    seller,
  });
  const bookingId = await ctx.db.insert("bookings", {
    ...booking,
    emails: { confirmationSentAt: createdAt, receiptSentAt: issuedAt },
    state: { at: issuedAt, kind: "paid", receipt },
    updatedAt: issuedAt,
  });
  const confirmationId = await insertDemoDelivery(ctx, { ...confirmation, bookingId });
  await insertDemoDelivery(ctx, {
    ...confirmation,
    bookingId,
    kind: "receipt",
    sentAt: issuedAt,
    trouble: undefined,
  });
  await recordDemoBookingHistory(ctx, {
    bookingId,
    confirmationId,
    kind: "paid",
    trouble: confirmation.trouble,
  });
}

/**
 * The demo course's cancelled class (`DEMO_CANCELLED_CLASS`), as
 * `classCancellations.cancel` would have left it, with an email to each
 * booking that holds a place on that day, as Resend would have left them
 * (`emailTrouble`), and their history. Written round the machines, as a seed
 * may: nothing was sent.
 */
async function insertDemoCancelledClass(ctx: MutationCtx) {
  const demo = DEMO_CANCELLED_CLASS;
  const course = await ctx.db
    .query("courses")
    .withIndex("by_slug", (q) => q.eq("slug", demo.courseSlug))
    .first();
  if (!course || course.deletedAt !== null) {
    return;
  }
  const at = middayOn(demo.cancelledOn);
  const cancellationId = await ctx.db.insert("classCancellations", {
    courseId: course._id,
    date: demo.date,
    sessionId: demo.sessionId,
    state: {
      at,
      emailParticipants: true,
      kind: "cancelled",
      message: demo.message,
      reason: demo.reason,
    },
  });
  await recordDemoHistory(ctx, {
    machine: "classCancellation",
    steps: [
      ["ADMIN_CANCELLED_CLASS", "start", "pending", "admin"],
      ["UNDO_WINDOW_PASSED", "pending", "cancelled", "timer"],
    ],
    subject: cancellationId,
  });
  const booked = (await spotHoldingBookings(ctx, course._id)).filter((booking) =>
    booking.sessionIds.includes(demo.sessionId),
  );
  for (const booking of booked) {
    const emailId = await insertDemoDelivery(ctx, {
      bookingId: booking._id,
      kind: "class_cancelled",
      sentAt: at,
      to: booking.participant.email,
      trouble: demo.emailTrouble.get(booking.participant.name),
    });
    await ctx.db.insert("classCancellationEmails", { cancellationId, emailId });
  }
}

/**
 * Makes previews and local backends ready to click through: saves the demo
 * seller details when none are saved (so "mark as paid" issues a receipt
 * straight away), and fills an empty `bookings` table with `DEMO_BOOKINGS`
 * for the demo courses that exist: paid ones with receipts, unpaid ones and
 * a cancelled one, with one session day nearly full. Sends no email. Does
 * nothing to bookings once any exists, so it is safe to run on every deploy.
 * Run it after `seedPlaceholderCourses`.
 */
export const seedDemoBookings = internalMutation({
  args: {},
  handler: async (ctx) => {
    refuseOnProduction();
    const seller = (await getStoredSeller(ctx)) === null;
    if (seller) {
      await saveCheckedSeller(ctx, DEMO_SELLER);
    }
    if (await ctx.db.query("bookings").first()) {
      return { bookings: 0, seller };
    }
    let bookings = 0;
    for (const [index, demo] of DEMO_BOOKINGS.entries()) {
      const course = await ctx.db
        .query("courses")
        .withIndex("by_slug", (q) => q.eq("slug", demo.courseSlug))
        .first();
      if (course && course.deletedAt === null) {
        await insertDemoBooking(ctx, { course, demo, index });
        bookings += 1;
      }
    }
    await insertDemoCancelledClass(ctx);
    return { bookings, seller };
  },
  returns: v.object({ bookings: v.number(), seller: v.boolean() }),
});

/**
 * Makes sure the demo admin (`DEMO_ADMIN`, test@example.com / password)
 * exists and is an admin: signs it up through Better Auth if the email is
 * free, makes its profile if it has none, and sets `isAdmin`. Also makes
 * its own admin calendar address (a `calendarFeeds` row) when it has none.
 * A password changed since is left alone. Safe to run on every deploy.
 */
export const seedDemoAdmin = internalMutation({
  args: {},
  handler: async (ctx) => {
    refuseOnProduction();
    const existing = await ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "user",
      where: [{ field: "email", value: DEMO_ADMIN.email }],
    });
    const created = !existing;
    const userId = created ? await signUpDemoAdmin(ctx) : String(existing._id);
    await ensureUserProfileForAuthUser(ctx, { localeHint: null, timeZoneHint: null, userId });
    await setAdminForUser(ctx, { isAdmin: true, userId });
    // So the calendar card at `/admin/settings` has an address to try.
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (profile) {
      await ensureCalendarFeedToken(ctx, profile._id);
    }
    return { created, email: DEMO_ADMIN.email };
  },
  returns: v.object({ created: v.boolean(), email: v.string() }),
});

async function signUpDemoAdmin(ctx: MutationCtx) {
  const signedUp = await createAuth(ctx).api.signUpEmail({
    body: { email: DEMO_ADMIN.email, name: DEMO_ADMIN.name, password: DEMO_ADMIN.password },
  });
  return signedUp.user.id;
}
