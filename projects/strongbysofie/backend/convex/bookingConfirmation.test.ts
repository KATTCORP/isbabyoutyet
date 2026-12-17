import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents, signedInUser } from "./test.setup";

/**
 * `bookings.start` waits for the confirmation: on Vercel, Resend must accept
 * it before the booking is answered, and one Resend refuses undoes the
 * booking. Resend is a stubbed `fetch`: nothing is sent.
 */

type StartArgs = FunctionArgs<typeof api.bookings.start>;

/**
 * A production backend on 12 January 2027 whose Resend answers `reply` for
 * each send (`fetch` stubbed), with fake timers and the logs captured.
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
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ errors, sends, t }, () => {
    errors.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];

function accepted(id: string) {
  return Response.json({ id });
}

/** What Resend answered on 2026-12-17 while the domain's records weren't verified. */
function domainNotVerified() {
  return Response.json(
    { message: "The strongbysofie.se domain is not verified.", name: "validation_error" },
    { status: 403 },
  );
}

async function openCourse(t: TestConvex, spotsPerSession: number | null) {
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

async function rejection(call: Promise<unknown>) {
  const error = await call.then(
    () => null,
    (caught: Error) => caught,
  );
  if (!(error instanceof ConvexError)) {
    throw new TypeError(`expected a ConvexError, got ${String(error)}`);
  }
  return error.data;
}

test("a booking is answered once Resend has accepted its confirmation, and keeps Resend's id", async () => {
  await using env = setup((to) => accepted(to === "anna@example.com" ? "re_anna" : "re_sofie"));
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);

  const booked = await t.action(api.bookings.start, startArgs(courseId));

  // The confirmation went out before the answer; Sofie's notification is scheduled.
  expect(env.sends).toHaveBeenCalledOnce();
  const stored = await rows(t);
  expect(stored.bookings[0]?.emails.confirmationSentAt).toBe(Date.now());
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

test("a confirmation Resend refuses undoes the booking, frees its place and is logged", async () => {
  await using env = setup(() => domainNotVerified());
  const t = env.t;
  const { courseId } = await openCourse(t, 1);

  expect(await rejection(t.action(api.bookings.start, startArgs(courseId)))).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["CONFIRMATION_NOT_SENT"],
  });

  expect(await rows(t)).toEqual({ bookings: [], deliveries: [] });
  const [course] = await t.query(api.courses.listPublic, {});
  expect(course?.sessions[0]?.spotsLeft).toBe(1);
  const logged = env.errors.mock.calls.map(([message]) => message);
  expect(logged).toEqual(["booking.confirmation_failed", "booking.unconfirmed_dropped"]);
  // The log names the booking by reference and says why, never who it was for.
  const failure = JSON.stringify(env.errors.mock.calls);
  expect(failure).toContain("Resend rejected the message (403)");
  expect(failure).not.toContain("anna@example.com");
  expect(failure).not.toContain("9802");
  // No notification was sent for a booking that doesn't exist.
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(env.sends).toHaveBeenCalledOnce();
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

  expect(await rejection(t.action(api.bookings.start, startArgs(courseId)))).toMatchObject({
    problems: ["CONFIRMATION_NOT_SENT"],
  });
  up = true;
  // The undone booking doesn't count against the place or the rate limit.
  const booked = await t.action(api.bookings.start, startArgs(courseId));
  expect(booked.status).toBe("booked");
});

test("a booking whose start died before the confirmation was accepted is removed after ten minutes", async () => {
  await using env = setup(() => accepted("re_unused"));
  const t = env.t;
  const { courseId } = await openCourse(t, 1);

  // Step 1 alone, as if the action stopped right after it.
  const half = await t.mutation(internal.bookings.insertBooking, startArgs(courseId));
  expect((await rows(t)).bookings).toHaveLength(1);
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect((await rows(t)).bookings).toEqual([]);
  expect(env.errors).toHaveBeenCalledWith("booking.unconfirmed_dropped", {
    reference: half.confirmation.reference,
  });
  expect(env.sends).not.toHaveBeenCalled();
});

test("a booking an admin already cancelled is never removed", async () => {
  await using env = setup(() => accepted("re_unused"));
  const t = env.t;
  const { admin, courseId } = await openCourse(t, null);
  const half = await t.mutation(internal.bookings.insertBooking, startArgs(courseId));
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
  const booked = await t.action(api.bookings.start, startArgs(courseId));
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const reason =
    "Resend rejected the message (403): validation_error: The strongbysofie.se domain is not verified.";
  expect(env.errors).toHaveBeenCalledWith("booking.notification_failed", {
    reason,
    reference: booked.reference,
  });
  const problems = await admin.query(api.bookings.emailProblems, {});
  expect(problems).toEqual([
    expect.objectContaining({
      kind: "notification",
      participantName: "Anna Andersson",
      problem: reason,
      reference: booked.reference,
      status: "rejected",
      to: "sofie@example.com",
    }),
  ]);

  const [problem] = problems ?? [];
  if (!problem) {
    throw new Error("expected the refused notification");
  }
  expect(await visitor.query(api.bookings.emailProblems, {})).toBeNull();
  await expect(
    visitor.mutation(api.bookings.dismissEmailProblem, { id: problem.id }),
  ).rejects.toThrow("Not authorized");

  // Handled: it leaves the overview, but the card keeps it.
  await admin.mutation(api.bookings.dismissEmailProblem, { id: problem.id });
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([]);
  const [card] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(card?.emails.map((email) => email.status)).toEqual(["accepted", "rejected"]);
});
