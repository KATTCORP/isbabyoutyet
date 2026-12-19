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
import type { ParticipantContact } from "../src/bookings";
import {
  DEMO_BOOKINGS,
  DEMO_CONFIRMATION_TROUBLE,
  DEMO_COURSES,
  DEMO_SELLER,
  SWISH_SIMULATOR_PAYEE,
} from "../src/demoData";
import type { DemoBooking, DemoConfirmationTrouble } from "../src/demoData";
import type { ReceiptPayment } from "../src/receipts";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { instructionIdFromUuid } from "../src/swish/paymentRequest";
import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { env, internalMutation } from "./_generated/server";
import { setAdminForUser } from "./admins";
import { createAuth } from "./auth";
import type { BookingEmailState } from "./bookingEmailValidators";
import type { BookingState } from "./bookingValidators";
import { ensureCalendarFeedToken } from "./calendarFeed";
import { PAYMENT_WINDOW_MS } from "./bookingMachine";
import { issueReceipt } from "./bookings";
import { insertCourse } from "./courses";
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
  /** What made it: the server for a confirmation sent when booking (before Swish payments), or the booking's step. */
  readonly bornBy: "booking" | "server";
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
  if (row.steps.length === 0) {
    return;
  }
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
  const booking = `booking:${delivery.bookingId}`;
  const born: DemoStep =
    delivery.kind === "receipt"
      ? ["RECEIPT_REQUESTED", "start", "sending", booking]
      : delivery.bornBy === "booking"
        ? ["CONFIRMATION_REQUESTED", "start", "sending", booking]
        : ["EMAIL_REQUESTED", "start", "sending", "server"];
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
function demoBookingSteps(kind: DemoBooking["state"]["kind"]): Array<DemoStep> {
  const legacy: DemoStep = ["PARTICIPANT_BOOKED", "start", "reserved", "participant"];
  const requested: Array<DemoStep> = [
    ["PARTICIPANT_BOOKED", "start", "requestingPayment", "participant"],
    ["SWISH_REQUEST_CREATED", "requestingPayment", "awaitingPayment", "server"],
  ];
  switch (kind) {
    case "legacyInvoiced": {
      return [legacy];
    }
    case "legacyPaid": {
      return [legacy, ["ADMIN_MARKED_PAID", "reserved", "paid", "admin"]];
    }
    case "cancelled": {
      return [legacy, ["ADMIN_CANCELLED", "reserved", "cancelled", "admin"]];
    }
    case "awaitingPayment": {
      return requested;
    }
    case "paidBySwish": {
      return [...requested, ["SWISH_REPORTED_PAID", "awaitingPayment", "paid", "server"]];
    }
    case "paymentFailed": {
      return [
        ...requested,
        ["SWISH_REPORTED_DECLINED", "awaitingPayment", "paymentFailed", "server"],
      ];
    }
    case "expired": {
      return [...requested, ["PAYMENT_WINDOW_PASSED", "awaitingPayment", "expired", "timer"]];
    }
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

/**
 * The steps a demo booking's admin notice took: none past
 * `awaitingPayment` while it isn't paid; to `sent` once paid without an
 * email; otherwise, told by its confirmation `confirmationId` once it
 * settled (delivered or bounced), or by its 15-minute timer while it was
 * delayed or retried.
 */
function demoNoticeSteps(row: {
  readonly confirmationId: string | null;
  readonly kind: DemoBooking["state"]["kind"];
  readonly trouble: DemoConfirmationTrouble | undefined;
}): Array<DemoStep> {
  const swish =
    row.kind !== "legacyInvoiced" && row.kind !== "legacyPaid" && row.kind !== "cancelled";
  const born: DemoStep = swish
    ? ["PARTICIPANT_BOOKED", "start", "awaitingPayment", "participant"]
    : ["PARTICIPANT_BOOKED", "start", "pending", "participant"];
  if (swish && row.kind !== "paidBySwish") {
    return [born];
  }
  if (row.confirmationId === null) {
    return [born, ["PAYMENT_CONFIRMED", "awaitingPayment", "sent", "booking"]];
  }
  const settled = row.trouble === undefined || row.trouble.status === "bounced";
  return [
    born,
    ...(swish ? [["PAYMENT_CONFIRMED", "awaitingPayment", "pending", "booking"] as const] : []),
    settled
      ? ["CONFIRMATION_SETTLED", "pending", "sent", `bookingEmail:${row.confirmationId}`]
      : ["SETTLE_DEADLINE_PASSED", "pending", "sent", "timer"],
  ];
}

/** Swish's reference for a demo payment: 32 hex digits, made up. */
function demoPaymentReference(index: number) {
  return `DEMO${String(index).padStart(2, "0")}${"0123456789ABCDEF".repeat(2)}`.slice(0, 32);
}

/**
 * Inserts one demo booking as `start`, Swish and an admin would have left
 * it, without sending anything or asking Swish: the price from the course,
 * the personnummer sealed, a receipt from the real number series when paid,
 * and its emails as delivered (or not, `DEMO_CONFIRMATION_TROUBLE`). One
 * still paying holds its places for four minutes from now, as a live
 * request would.
 */
async function insertDemoBooking(ctx: MutationCtx, insert: DemoInsert) {
  const { course, demo, index } = insert;
  const sessionsPerWeek = demo.sessionIds.length;
  const price = course.prices.find((candidate) => candidate.sessionsPerWeek === sessionsPerWeek);
  const seller = await getStoredSeller(ctx);
  if (!price || !seller) {
    throw new Error(`Demo booking ${index} has no price or no seller to be made with`);
  }
  const live = demo.state.kind === "awaitingPayment";
  const now = Date.now();
  const createdAt = live ? now : middayOn(demo.bookedOn);
  const email = `${asciiSlug(fullName(demo))}@example.com`;
  const contact: ParticipantContact =
    demo.contact === "email" ? { email, kind: "email" } : { kind: "none" };
  // Its own page works like a real booking's; the token is only in the (unsent) emails.
  const accessToken = newAccessToken();
  const instructionId = instructionIdFromUuid(crypto.randomUUID());
  const booking = {
    accessTokenEncrypted: await sealWithDeploymentKey(accessToken),
    accessTokenHash: await hashAccessToken(accessToken),
    amountSek: price.amountSek,
    courseId: course._id,
    createdAt,
    details: demo.details,
    locale: demo.locale,
    participant: {
      address: { city: "Malmö", postalCode: "211 00", street: `Exempelgatan ${index + 2}` },
      contact,
      name: fullName(demo),
      nameParts: { firstName: demo.firstName, kind: "firstAndLast", lastName: demo.lastName },
      personalNumberEncrypted: await sealWithDeploymentKey(demo.personalNumber),
    },
    reference:
      `SBSDEM${DEMO_REFERENCE_LETTERS.charAt(index % DEMO_REFERENCE_LETTERS.length)}${String(index).padStart(2, "2")}`.padEnd(
        11,
        "2",
      ),
    sessionIds: [...demo.sessionIds],
    sessionsPerWeek,
  } as const satisfies Omit<
    Doc<"bookings">,
    "_creationTime" | "_id" | "adminNoticeState" | "state" | "updatedAt"
  >;
  const receipt = async (payment: ReceiptPayment, issuedAt: number) =>
    await issueReceipt(ctx, { booking, course, issuedAt, payment, seller });
  let state: BookingState;
  switch (demo.state.kind) {
    case "legacyInvoiced": {
      state = { kind: "reserved", since: createdAt };
      break;
    }
    case "legacyPaid": {
      const issuedAt = middayOn(demo.state.paidOn);
      const payment: ReceiptPayment = {
        method: "legacyManual",
        paidOn: demo.state.paidOn,
        via: demo.state.via,
      };
      state = { at: issuedAt, kind: "paid", receipt: await receipt(payment, issuedAt) };
      break;
    }
    case "cancelled": {
      state = { at: createdAt + 24 * 60 * 60_000, kind: "cancelled" };
      break;
    }
    case "paidBySwish": {
      const issuedAt = createdAt + 40_000;
      const payment: ReceiptPayment = {
        method: "swish",
        paidOn: demo.bookedOn,
        paymentReference: demoPaymentReference(index),
      };
      state = { at: issuedAt, kind: "paid", receipt: await receipt(payment, issuedAt) };
      break;
    }
    case "awaitingPayment": {
      state = {
        expiresAt: createdAt + PAYMENT_WINDOW_MS,
        instructionId,
        kind: "awaitingPayment",
        payeeAlias: SWISH_SIMULATOR_PAYEE,
        requestedAt: createdAt + 1500,
        since: createdAt,
        // Made up: Swish has no such request, so the app can't open it.
        token: `demo-${instructionId.toLowerCase()}`,
      };
      break;
    }
    case "paymentFailed": {
      state = {
        at: createdAt + 50_000,
        failure: { kind: "declined" },
        instructionId,
        kind: "paymentFailed",
        payeeAlias: SWISH_SIMULATOR_PAYEE,
      };
      break;
    }
    case "expired": {
      state = {
        at: createdAt + PAYMENT_WINDOW_MS,
        instructionId,
        kind: "expired",
        payeeAlias: SWISH_SIMULATOR_PAYEE,
      };
      break;
    }
    default: {
      const _exhaustive: never = demo.state;
      return _exhaustive;
    }
  }
  const legacy =
    state.kind === "reserved" ||
    demo.state.kind === "legacyPaid" ||
    demo.state.kind === "cancelled";
  const confirmed = legacy || state.kind === "paid";
  const notice: Doc<"bookings">["adminNoticeState"] = confirmed
    ? // The admins heard of every confirmed demo booking long ago.
      { at: createdAt, kind: "sent" }
    : { kind: "awaitingPayment" };
  const bookingId = await ctx.db.insert("bookings", {
    ...booking,
    adminNoticeState: notice,
    state,
    updatedAt: "at" in state ? state.at : createdAt,
  });
  const trouble = DEMO_CONFIRMATION_TROUBLE.get(index);
  const confirmationId =
    confirmed && contact.kind === "email"
      ? await insertDemoDelivery(ctx, {
          bookingId,
          bornBy: legacy ? "server" : "booking",
          kind: "confirmation",
          sentAt: state.kind === "paid" && !legacy ? state.at : createdAt,
          to: contact.email,
          trouble,
        })
      : null;
  if (demo.state.kind === "legacyPaid" && state.kind === "paid" && contact.kind === "email") {
    await insertDemoDelivery(ctx, {
      bookingId,
      bornBy: "booking",
      kind: "receipt",
      sentAt: state.at,
      to: contact.email,
      trouble: undefined,
    });
  }
  await recordDemoHistory(ctx, {
    machine: "booking",
    steps: demoBookingSteps(demo.state.kind),
    subject: bookingId,
  });
  await recordDemoHistory(ctx, {
    machine: "adminNotice",
    steps: demoNoticeSteps({ confirmationId, kind: demo.state.kind, trouble }),
    subject: bookingId,
  });
}

/**
 * Makes previews and local backends ready to click through: saves the demo
 * seller details when none are saved (with the Swish simulator's number, so
 * a booking can be paid at once), and fills an empty `bookings` table with
 * `DEMO_BOOKINGS` for the demo courses that exist: a booking in every state
 * (paid with Swish with and without an email, paying, declined, run out,
 * and from before Swish payments invoiced, marked paid and cancelled), with
 * one session day nearly full. Sends no email and asks Swish nothing. Does
 * nothing to bookings once any exists, so it is safe to run on every
 * deploy. Run it after `seedPlaceholderCourses`.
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
    // The one still paying holds its places until its timer runs out: the loop hears of it.
    await ctx.scheduler.runAfter(0, internal.machines.wakeTimerLoop, {});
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
