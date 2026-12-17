import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { DEMO_SELLER } from "../src/demoData";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { bookedOf, modules, registerComponents, rejectionOf, signedInUser } from "./test.setup";

/**
 * `bookings.start` waits for the confirmation: on Vercel, Resend must accept
 * it before the booking is answered, and one Resend refuses undoes the
 * booking. Resend is a stubbed `fetch`: nothing is sent.
 */

type StartArgs = FunctionArgs<typeof api.bookings.start>;

/**
 * A production backend on 12 January 2027 whose Resend answers `reply` for
 * each send (`fetch` stubbed), with fake timers and the logs captured
 * (`errors`: `console.error`, which convex-test also writes a failed
 * scheduled function to; `warnings`: `console.warn`).
 */
function setup(reply: (to: string) => Response) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("VERCEL_ENV", "production");
  // Production refuses the development key; any other 32 bytes will do.
  vi.stubEnv("PERSONAL_DATA_KEY", btoa("p".repeat(32)));
  const sends = vi.fn<typeof fetch>(async (_url, init) => {
    const body: { to: Array<string> } = JSON.parse(String(init?.body));
    return reply(body.to[0] ?? "");
  });
  vi.stubGlobal("fetch", sends);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ errors, sends, t, warnings }, () => {
    errors.mockRestore();
    warnings.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];

function accepted(id: string) {
  return Response.json({ id });
}

/** What Resend answers for an address it won't send to (`422 validation_error` about `to`). */
function invalidTo() {
  return Response.json(
    {
      message:
        "Invalid `to` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.",
      name: "validation_error",
      statusCode: 422,
    },
    { status: 422 },
  );
}

/** What Resend answered on 2026-12-17 while the domain's records weren't verified. */
function domainNotVerified() {
  return Response.json(
    { message: "The strongbysofie.se domain is not verified.", name: "validation_error" },
    { status: 403 },
  );
}

type OpenCourse = { admin: Awaited<ReturnType<typeof signedInUser>>; courseId: string };

async function openCourse(t: TestConvex, spotsPerSession: number | null): Promise<OpenCourse> {
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const courseId = await admin.mutation(api.courses.create, {
    course: {
      kind: "tjejtraning",
      prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
      sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
      slug: null,
      spotsPerSession,
      startDate: "2027-01-19",
      status: "open",
      summary: { en: "Six weeks.", sv: "Sex veckor." },
      title: { en: "Women's muay thai", sv: "Tjejpasset" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
  });
  return { admin, courseId };
}

function startArgs(courseId: string, email = "anna@example.com"): StartArgs {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      email,
      firstName: "Anna",
      lastName: "Andersson",
      // From Skatteverket's published test numbers; nobody's.
      personalNumber: "18900101-9802",
    },
    sessionIds: ["tue"],
  };
}

async function rows(t: TestConvex) {
  return await t.run(async (ctx) => ({
    bookings: await ctx.db.query("bookings").collect(),
    deliveries: await ctx.db.query("emailDeliveries").collect(),
  }));
}

/** Step 1 of `start` alone, as if the action stopped right after it. */
async function inserted(t: TestConvex, args: StartArgs) {
  const half = await t.mutation(internal.bookings.insertBooking, args);
  if (half.outcome !== "booked") {
    throw new Error(`expected a booking, got ${JSON.stringify(half.rejection)}`);
  }
  return half;
}

test("a booking is answered once Resend has accepted its confirmation, and keeps Resend's id", async () => {
  await using env = setup((to) => accepted(to === "anna@example.com" ? "re_anna" : "re_sofie"));
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);

  const before = Date.now();
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));

  // The confirmation went out before the answer; Sofie's notification is scheduled.
  expect(env.sends).toHaveBeenCalledOnce();
  const stored = await rows(t);
  // Marked sent while `start` ran, at the moment its delivery was recorded.
  const sentAt = stored.bookings[0]?.emails.confirmationSentAt ?? 0;
  expect(sentAt).toBeGreaterThanOrEqual(before);
  expect(stored.deliveries[0]?.statusAt).toBe(sentAt);
  expect(stored.deliveries).toMatchObject([
    { kind: "confirmation", resendId: "re_anna", status: "accepted", to: "anna@example.com" },
  ]);

  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const listed = await admin.query(api.bookings.listForCourse, { courseId });
  expect(listed?.[0]?.reference).toBe(booked.reference);
  expect(listed?.[0]?.emails.map((email) => [email.kind, email.status])).toEqual([
    ["confirmation", "accepted"],
    ["notification", "accepted"],
  ]);
  expect((await rows(t)).deliveries.map((delivery) => delivery.resendId)).toEqual([
    "re_anna",
    "re_sofie",
  ]);
  // The safety net found a confirmed booking and left it alone.
  expect((await rows(t)).bookings).toHaveLength(1);
  expect(env.errors).not.toHaveBeenCalled();
});

test("a confirmation Resend refuses undoes the booking, frees its place, and is reported with Resend's reason", async () => {
  await using env = setup(() => domainNotVerified());
  const t = env.t;
  const { courseId } = await openCourse(t, 1);

  expect(await t.action(api.bookings.start, startArgs(courseId))).toEqual({
    outcome: "rejected",
    rejection: {
      code: "BOOKING_REJECTED",
      fullSessionIds: [],
      problems: ["CONFIRMATION_NOT_SENT"],
    },
  });

  expect(await rows(t)).toEqual({ bookings: [], deliveries: [] });
  const [course] = await t.query(api.courses.listPublic, {});
  expect(course?.sessions[0]?.spotsLeft).toBe(1);
  expect(env.warnings.mock.calls.map(([message]) => message)).toEqual([
    "booking.unconfirmed_dropped",
  ]);
  // No notification was sent for a booking that doesn't exist; the report fails, for Sentry.
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(env.sends).toHaveBeenCalledOnce();
  expect(env.errors.mock.calls).toEqual([
    [
      "booking.confirmation_failed",
      {
        reason:
          "Resend rejected the message (403): validation_error: The strongbysofie.se domain is not verified.",
        reference: expect.stringMatching(/^[A-Z0-9]{6}$/),
      },
    ],
    [
      "Error when running scheduled function bookings:reportUnsentConfirmation",
      expect.objectContaining({
        message: expect.stringMatching(
          /^Confirmation not sent for booking [A-Z0-9]{6}: Resend rejected the message \(403\): validation_error: The strongbysofie\.se domain is not verified\.$/,
        ),
      }),
    ],
  ]);
  // Everything logged and reported names the booking by reference and says why, never who it was for.
  const failure = JSON.stringify([
    env.errors.mock.calls.map((call) =>
      call.map((part) => (part instanceof Error ? part.message : part)),
    ),
    env.warnings.mock.calls,
  ]);
  expect(failure).not.toContain("anna@example.com");
  expect(failure).not.toContain("9802");
  expect(failure).not.toContain("/booking/");
});

test("an address Resend won't send to is the person's to fix: no error, and the booking is undone", async () => {
  await using env = setup((to) =>
    to === "anna..andersson@example.com" ? invalidTo() : accepted("re_anna"),
  );
  const t = env.t;
  const { courseId } = await openCourse(t, 1);

  expect(
    await t.action(api.bookings.start, startArgs(courseId, "anna..andersson@example.com")),
  ).toEqual({
    outcome: "rejected",
    rejection: { code: "BOOKING_REJECTED", fullSessionIds: [], problems: ["EMAIL_UNDELIVERABLE"] },
  });
  expect(await rows(t)).toEqual({ bookings: [], deliveries: [] });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  // Nothing failed, so nothing reaches Sentry: a warning says why, without the address.
  expect(env.errors).not.toHaveBeenCalled();
  expect(env.warnings.mock.calls).toEqual([
    [
      "booking.confirmation_undeliverable",
      {
        reason:
          "Resend rejected the message (422): validation_error: Invalid `to` field. The email address needs to follow the `<address>` or `Name <<address>>` format.",
        reference: expect.stringMatching(/^[A-Z0-9]{6}$/),
      },
    ],
    ["booking.unconfirmed_dropped", { reference: expect.stringMatching(/^[A-Z0-9]{6}$/) }],
  ]);
  expect(JSON.stringify(env.warnings.mock.calls)).not.toContain("anna..andersson@example.com");

  // The place was freed: with the address fixed, the same person books it.
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  expect(booked.status).toBe("booked");
});

test("the report of a confirmation not sent fails with the reference and the reason", async () => {
  await using env = setup(() => accepted("re_unused"));
  await expect(
    env.t.mutation(internal.bookings.reportUnsentConfirmation, {
      reason: "Resend is not configured (set RESEND_API_KEY on Vercel Preview/Production).",
      reference: "K7QXMP",
    }),
  ).rejects.toThrow(
    "Confirmation not sent for booking K7QXMP: Resend is not configured (set RESEND_API_KEY on Vercel Preview/Production).",
  );
});

test("Resend being down is the same as refusing: the person can book again once it is back", async () => {
  let up = false;
  await using env = setup(() => {
    if (!up) {
      throw new TypeError("fetch failed");
    }
    return accepted("re_later");
  });
  const t = env.t;
  const { courseId } = await openCourse(t, 1);

  expect(await rejectionOf(t.action(api.bookings.start, startArgs(courseId)))).toMatchObject({
    problems: ["CONFIRMATION_NOT_SENT"],
  });
  // Unreachable isn't the person's fault: reported like any failure of ours.
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(env.errors.mock.calls.map(([message]) => message)).toEqual([
    "booking.confirmation_failed",
    "Error when running scheduled function bookings:reportUnsentConfirmation",
  ]);
  up = true;
  // The undone booking doesn't count against the place or the rate limit.
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  expect(booked.status).toBe("booked");
});

test("a booking whose start died before the confirmation was accepted is removed after ten minutes", async () => {
  await using env = setup(() => accepted("re_unused"));
  const t = env.t;
  const { courseId } = await openCourse(t, 1);

  // Step 1 alone, as if the action stopped right after it.
  const half = await inserted(t, startArgs(courseId));
  expect((await rows(t)).bookings).toHaveLength(1);
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect((await rows(t)).bookings).toEqual([]);
  expect(env.warnings).toHaveBeenCalledWith("booking.unconfirmed_dropped", {
    reference: half.booking.reference,
  });
  expect(env.sends).not.toHaveBeenCalled();
});

test("a booking an admin already cancelled is never removed", async () => {
  await using env = setup(() => accepted("re_unused"));
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);
  const half = await inserted(t, startArgs(courseId));
  await admin.mutation(api.bookings.cancel, { bookingId: half.bookingId });

  await t.mutation(internal.bookings.dropUnconfirmed, { bookingId: half.bookingId });
  expect((await rows(t)).bookings.map((booking) => booking.status)).toEqual(["cancelled"]);
});

test("a notification Resend refuses is listed for admins until one marks it handled", async () => {
  await using env = setup((to) =>
    to === "sofie@example.com" ? domainNotVerified() : accepted("re_anna"),
  );
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const later = await bookedOf(
    t.action(api.bookings.start, startArgs(courseId, "bea@example.com")),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const reason =
    "Resend rejected the message (403): validation_error: The strongbysofie.se domain is not verified.";
  expect(env.errors).toHaveBeenCalledWith("booking.notification_failed", {
    reason,
    reference: booked.reference,
  });
  const problems = await admin.query(api.bookings.emailProblems, {});
  // Newest first.
  expect(problems?.map((listed) => listed.reference)).toEqual([later.reference, booked.reference]);
  expect(problems?.[1]).toEqual(
    expect.objectContaining({
      kind: "notification",
      participantName: "Anna Andersson",
      problem: reason,
      reference: booked.reference,
      status: "rejected",
      to: "sofie@example.com",
    }),
  );

  const problem = problems?.[1];
  if (!problem) {
    throw new Error("expected the refused notification");
  }
  expect(await visitor.query(api.bookings.emailProblems, {})).toBeNull();
  await expect(
    visitor.mutation(api.bookings.dismissEmailProblem, { id: problem.id }),
  ).rejects.toThrow("Not authorized");

  // Handled: it leaves the overview, but the card keeps it.
  await admin.mutation(api.bookings.dismissEmailProblem, { id: problem.id });
  expect(
    (await admin.query(api.bookings.emailProblems, {}))?.map((listed) => listed.reference),
  ).toEqual([later.reference]);
  const [, card] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(card?.emails.map((email) => email.status)).toEqual(["accepted", "rejected"]);
});

test("a receipt Resend refuses is recorded with Resend's answer, and its action fails to be run again", async () => {
  await using env = setup((to) =>
    to === "anna@example.com" ? accepted("re_anna") : accepted("re_sofie"),
  );
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const [row] = (await rows(t)).bookings;
  if (!row) {
    throw new Error("expected the booking");
  }
  env.sends.mockImplementation(async () => domainNotVerified());
  await admin.mutation(api.bookings.markPaid, {
    bookingId: row._id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await t.run(async (ctx) => {
    // Run the receipt by hand below, to see it fail.
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) {
      if (job.state.kind === "pending") {
        await ctx.scheduler.cancel(job._id);
      }
    }
  });

  await expect(
    t.action(internal.bookingEmail.sendReceiptEmail, { bookingId: row._id }),
  ).rejects.toThrow("wasn't sent: Resend rejected the message (403)");
  const receipt = (await rows(t)).deliveries.find((delivery) => delivery.kind === "receipt");
  expect(receipt).toMatchObject({ resendId: null, status: "rejected", to: "anna@example.com" });
  expect((await rows(t)).bookings[0]?.emails.receiptSentAt).toBeNull();
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({ kind: "receipt", reference: booked.reference }),
  ]);
});

test("a receipt whose booking link can't be made isn't sent", async () => {
  await using env = setup(() => accepted("re_any"));
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const [row] = (await rows(t)).bookings;
  if (!row) {
    throw new Error("expected the booking");
  }
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      accessTokenEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
    });
  });
  await admin.mutation(api.bookings.markPaid, {
    bookingId: row._id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  env.sends.mockClear();

  await expect(
    t.action(internal.bookingEmail.sendReceiptEmail, { bookingId: row._id }),
  ).rejects.toThrow("access token is unreadable");
  expect(env.sends).not.toHaveBeenCalled();
});

test("the steps do nothing for a booking that is gone, and its email problems aren't listed", async () => {
  await using env = setup((to) =>
    to === "sofie@example.com" ? domainNotVerified() : accepted("re_anna"),
  );
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);
  await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const [row] = (await rows(t)).bookings;
  if (!row) {
    throw new Error("expected the booking");
  }
  // Never done by the app (bookings are only removed before they are confirmed).
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", row._id);
  });

  expect(
    await t.mutation(internal.bookings.confirmationAccepted, {
      bookingId: row._id,
      resendId: "re_late",
      status: "accepted",
      to: "anna@example.com",
    }),
  ).toBeNull();
  expect(
    await t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: row._id }),
  ).toBeNull();
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([]);
  // A webhook event about one of its emails is still recorded, without a reference.
  const arrived = Date.now();
  expect(
    await t.mutation(internal.emailDeliveries.recordEvent, {
      problem: null,
      resendId: "re_anna",
      status: "delivered",
      statusAt: 0,
    }),
  ).toEqual({ changed: true, kind: "confirmation", reference: null });
  const delivered = (await rows(t)).deliveries.find((delivery) => delivery.resendId === "re_anna");
  // No time in the event: the time it arrived (Convex's clock, never the event's 0).
  expect(delivered?.statusAt).toBeGreaterThanOrEqual(arrived);
});

test("an unconfirmed booking is removed with whatever emails it recorded", async () => {
  await using env = setup(() => accepted("re_unused"));
  const t = env.t;
  const { courseId } = await openCourse(t, null);
  const half = await inserted(t, startArgs(courseId));
  await t.mutation(internal.emailDeliveries.recordSent, {
    bookingId: half.bookingId,
    kind: "notification",
    problem: null,
    resendId: null,
    status: "logged",
    to: "sofie@example.com",
  });

  await t.mutation(internal.bookings.dropUnconfirmed, { bookingId: half.bookingId });
  expect(await rows(t)).toEqual({ bookings: [], deliveries: [] });
});
