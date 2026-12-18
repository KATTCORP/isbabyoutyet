import { drawStateDiagram } from "@convex-dev/state-machines";
import { advanceTime } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { DEMO_SELLER } from "../src/demoData";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import readme from "../README.md?raw";
import { UNDO_WINDOW_MS, classCancellation, undoWindowMs } from "./classCancellationMachine";
import { CANCELLATION_EMAIL_SPACING_MS } from "./classCancellations";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  bookedOf,
  keepAppIdsApart,
  modules,
  registerComponents,
  rejectionOf,
  signedInUser,
} from "./test.setup";

/**
 * Sofie cancels a class (backend README, Cancelled classes): the class, its
 * emails to everyone booked on it, and what the site, the booking pages and
 * the calendar feed say. Resend is a stubbed `fetch`: nothing is sent.
 */

type StartArgs = FunctionArgs<typeof api.bookings.start>;
type CancelArgs = FunctionArgs<typeof api.classCancellations.cancel>;

/** One call to Resend: who it was for, its idempotency key, and what it said. */
type Send = { at: number; key: string | null; subject: string; text: string; to: string };

/**
 * A production backend on 12 January 2027 whose Resend answers `reply`
 * for each send, with fake timers and the logs silenced.
 */
function setup(reply: (to: string) => Response) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("PERSONAL_DATA_KEY", btoa("p".repeat(32)));
  const log: Array<Send> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_url, init) => {
      const body: { subject: string; text: string; to: Array<string> } = JSON.parse(
        String(init?.body),
      );
      const to = body.to[0] ?? "";
      log.push({
        at: Date.now(),
        key: new Headers(init?.headers).get("Idempotency-Key"),
        subject: body.subject,
        text: body.text,
        to,
      });
      return reply(to);
    }),
  );
  const quiet = [
    vi.spyOn(console, "error").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
    vi.spyOn(console, "log").mockImplementation(() => {}),
    // The backoff's jitter at its middle.
    vi.spyOn(Math, "random").mockReturnValue(0.5),
  ];
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ log, t }, () => {
    for (const spy of quiet) {
      spy.mockRestore();
    }
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];

let resendIds = 0;

/** Resend takes everything, each under an id of its own. */
function acceptsAll(to: string) {
  resendIds += 1;
  return Response.json({ id: `re_${resendIds}_${to}` });
}

type Course = { admin: Awaited<ReturnType<typeof signedInUser>>; courseId: Id<"courses"> };

/**
 * A six-week mammaträning from Tuesday 19 January 2027 on Tuesdays and
 * Thursdays (or a single class: one Tuesday), with the demo seller saved.
 */
async function openCourse(
  t: TestConvex,
  opts: { spotsPerSession: number | null; weeks: number },
): Promise<Course> {
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const single = opts.weeks === 1;
  const courseId = await admin.mutation(api.courses.create, {
    course: {
      kind: "mammatraning",
      prices: single
        ? [{ amountSek: 150, sessionsPerWeek: 1 }]
        : [
            { amountSek: 960, sessionsPerWeek: 1 },
            { amountSek: 1650, sessionsPerWeek: 2 },
          ],
      sessions: [
        { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
        ...(single
          ? []
          : [{ endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 } as const]),
      ],
      slug: null,
      spotsPerSession: opts.spotsPerSession,
      startDate: "2027-01-19",
      status: "open",
      summary: { en: "Six weeks.", sv: "Sex veckor." },
      title: { en: "Postnatal training", sv: "Mammaträning" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: opts.weeks,
    },
  });
  return { admin, courseId };
}

function startArgs(
  courseId: string,
  opts: { email: string; locale: "en" | "sv"; sessionIds: Array<string> },
): StartArgs {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: opts.locale,
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      email: opts.email,
      firstName: opts.email.split("@")[0] ?? "Anna",
      lastName: "Andersson",
      // From Skatteverket's published test numbers; nobody's.
      personalNumber: "18900101-9802",
    },
    sessionIds: opts.sessionIds,
  };
}

/** Runs what is due now (zero-delay jobs and what they schedule at once), but no retry. */
async function runDueNow(t: TestConvex, seconds = 3) {
  for (let round = 0; round < seconds; round += 1) {
    vi.advanceTimersByTime(1000);
    await t.finishInProgressScheduledFunctions();
  }
}

/** Lets a cancellation's undo window pass (its `UNDO_WINDOW_PASSED` timer), then what follows it. */
async function passUndoWindow(t: TestConvex) {
  await advanceTime(t, UNDO_WINDOW_MS + 1000);
  await runDueNow(t);
}

function cancelArgs(courseId: string, overrides: Partial<CancelArgs>): CancelArgs {
  return {
    courseId,
    date: "2027-02-02",
    emailParticipants: true,
    message: "Vi ses på torsdag i stället! 💕",
    reason: "Jag är sjuk 🤒",
    sessionId: "tue",
    ...overrides,
  };
}

/** The cancellation emails, as `bookingEmails` rows with their state beside them. */
async function cancellationEmails(t: TestConvex) {
  return await t.run(async (ctx) =>
    (await ctx.db.query("bookingEmails").collect())
      .filter((row) => row.kind === "class_cancelled")
      .map((row) => ({ ...row.state, bookingId: row.bookingId, id: row._id, to: row.to })),
  );
}

/** What a refused call threw, as its `ConvexError` code (or message). */
async function failureOf(call: Promise<unknown>) {
  return await call.then(
    () => "done",
    (error: { data?: { code?: string }; message: string }) => error.data?.code ?? error.message,
  );
}

test("cancelling a class emails everyone booked on that day, one after the other, in their language", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  const anna = await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "anna@example.com", locale: "sv", sessionIds: ["tue", "thu"] }),
    ),
  );
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "beth@example.com", locale: "en", sessionIds: ["tue"] }),
    ),
  );
  // Booked on Thursdays only, and a booking Sofie cancelled: neither hears of a Tuesday.
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "cleo@example.com", locale: "sv", sessionIds: ["thu"] }),
    ),
  );
  const dora = await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "dora@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  const [doraRow] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(doraRow?.reference).toBe(dora.reference);
  await admin.mutation(api.bookings.cancel, { bookingId: doraRow!.id });
  await runDueNow(t);
  env.log.length = 0;

  const cancelled = await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, { reason: "  Jag är sjuk 🤒  " }),
  );
  expect(cancelled.alreadyCancelled).toBe(false);
  await passUndoWindow(t);

  // One each to Anna and Beth, under keys of their own, the second a moment after the first.
  const emails = await cancellationEmails(t);
  expect(emails.map((email) => email.to).toSorted()).toEqual([
    "anna@example.com",
    "beth@example.com",
  ]);
  expect(env.log.map((send) => send.to)).toEqual(["anna@example.com", "beth@example.com"]);
  expect(env.log.map((send) => send.key)).toEqual(
    ["anna@example.com", "beth@example.com"].map((to) => {
      const email = emails.find((candidate) => candidate.to === to);
      return `${email?.bookingId}:class_cancelled:${email?.id}`;
    }),
  );
  const [first, second] = env.log;
  expect(first?.subject).toBe("Inställt: Mammaträning, tisdag 2 februari 2027");
  expect(first?.text).toContain(
    "Tyvärr måste jag ställa in passet tisdag 2 februari 2027 10:00–11:00.",
  );
  expect(first?.text).toContain("Jag är sjuk 🤒");
  expect(first?.text).toContain("Vi ses på torsdag i stället! 💕");
  expect(first?.text).toContain("Dina andra pass blir av som vanligt.");
  expect(second?.subject).toBe("Cancelled: Postnatal training, Tuesday, 2 February 2027");
  expect(emails.every((email) => email.kind === "accepted")).toBe(true);
  // A cancellation isn't the receipt: the booking's own record of what went out is untouched.
  const annaRow = await t.run(
    async (ctx) =>
      await ctx.db
        .query("bookings")
        .withIndex("by_reference", (q) => q.eq("reference", anna.reference))
        .unique(),
  );
  expect(annaRow?.emails.receiptSentAt).toBeNull();

  // Again (a double click): nothing changes, and nobody is emailed twice.
  expect(await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, {}))).toEqual({
    alreadyCancelled: true,
    cancellationId: cancelled.cancellationId,
  });
  await runDueNow(t);
  expect(await cancellationEmails(t)).toHaveLength(2);
  expect(env.log).toHaveLength(2);

  // Admin's class list: the class, its reason and message, each email and where it stands.
  const list = await admin.query(api.classCancellations.listForCourse, { courseId });
  expect(list?.cancellations).toEqual([
    expect.objectContaining({
      date: "2027-02-02",
      emailParticipants: true,
      matches: true,
      message: "Vi ses på torsdag i stället! 💕",
      reason: "Jag är sjuk 🤒",
      sessionId: "tue",
    }),
  ]);
  expect(list?.cancellations[0]?.emails.map((email) => [email.to, email.status])).toEqual([
    ["anna@example.com", "accepted"],
    ["beth@example.com", "accepted"],
  ]);
  expect(list?.bookings.map((booking) => [booking.email, booking.status])).toEqual([
    ["anna@example.com", "booked"],
    ["beth@example.com", "booked"],
    ["cleo@example.com", "booked"],
  ]);

  // The site says it, with the reason; Anna's page too, and she still has the rest to pay for.
  const course = await t.query(api.courses.getPublicByRef, { ref: courseId });
  expect(course?.cancelledClasses).toEqual([
    {
      cancelledAt: list?.cancellations[0]?.at,
      date: "2027-02-02",
      reason: "Jag är sjuk 🤒",
      sessionId: "tue",
    },
  ]);
  const page = await t.query(api.bookings.byToken, { token: anna.accessToken });
  expect(page?.cancelledClasses.map((cls) => cls.date)).toEqual(["2027-02-02"]);
  expect(page?.payment).not.toBeNull();
  expect(page?.nothingLeft).toBe(false);
  // Bookings go on: the other Tuesdays are still on.
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "eva@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
});

test("a rate-limited email waits its turn, then goes, and Resend's webhook says it arrived", async () => {
  let limited = true;
  await using env = setup((to) => {
    if (limited && to === "beth@example.com") {
      return Response.json(
        { message: "Too many requests", name: "rate_limit_exceeded" },
        { headers: { "Retry-After": "2" }, status: 429 },
      );
    }
    // Our domain, not yet verified: refused for good, until an admin tries it again.
    if (limited && to === "cleo@example.com") {
      return Response.json(
        { message: "The strongbysofie.se domain is not verified.", name: "validation_error" },
        { status: 403 },
      );
    }
    return acceptsAll(to);
  });
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: null, weeks: 6 });
  for (const email of ["anna@example.com", "beth@example.com", "cleo@example.com"]) {
    await bookedOf(
      t.mutation(
        api.bookings.start,
        startArgs(courseId, { email, locale: "sv", sessionIds: ["tue"] }),
      ),
    );
  }
  await runDueNow(t);

  await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, { message: null }));
  await passUndoWindow(t);
  const beth = async () =>
    (await cancellationEmails(t)).find((email) => email.to === "beth@example.com");
  expect(await beth()).toMatchObject({ attempts: 1, kind: "retrying" });

  limited = false;
  await advanceTime(t, 10 * 60_000);
  const sent = await beth();
  expect(sent).toMatchObject({ attempts: 2, kind: "silent" });
  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: sent && "resendId" in sent ? sent.resendId : "",
    status: "delivered",
    statusAt: Date.now(),
  });
  expect(await beth()).toMatchObject({ kind: "delivered" });
  const list = await admin.query(api.classCancellations.listForCourse, { courseId });
  expect(
    list?.cancellations[0]?.emails.find((email) => email.to === "beth@example.com"),
  ).toMatchObject({ attempts: 2, retryable: false, status: "delivered" });
  // Cleo's was refused for a reason of ours: "Försök igen" sends it, once it is fixed.
  const cleo = list?.cancellations[0]?.emails.find((email) => email.to === "cleo@example.com");
  expect(cleo).toMatchObject({ retryable: true, status: "rejected" });
  await admin.mutation(api.bookings.retryEmail, { id: cleo!.id });
  await runDueNow(t);
  const retried = await admin.query(api.classCancellations.listForCourse, { courseId });
  expect(
    retried?.cancellations[0]?.emails.find((email) => email.to === "cleo@example.com"),
  ).toMatchObject({ retryable: false, status: "accepted" });
});

test("without the box ticked, nobody is emailed; the site and the calendar feed still say it", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "anna@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  await runDueNow(t);
  env.log.length = 0;

  await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, { date: "2027-01-28", emailParticipants: false, sessionId: "thu" }),
  );
  await passUndoWindow(t);
  expect(env.log).toEqual([]);
  expect(await cancellationEmails(t)).toEqual([]);
  const list = await admin.query(api.classCancellations.listForCourse, { courseId });
  // Her message was for an email that never went: it isn't kept.
  expect(list?.cancellations[0]).toMatchObject({
    emailParticipants: false,
    emails: [],
    message: null,
  });

  // A second one, earlier in the course: both listed, earliest first.
  await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, { date: "2027-01-26", emailParticipants: false }),
  );
  await passUndoWindow(t);
  expect(
    (await t.query(api.courses.getPublicByRef, { ref: courseId }))?.cancelledClasses.map(
      (cls) => `${cls.sessionId} ${cls.date}`,
    ),
  ).toEqual(["tue 2027-01-26", "thu 2027-01-28"]);
  // Who has paid, as Sofie decides about refunds.
  const [annaRow] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  await admin.mutation(api.bookings.markPaid, {
    bookingId: annaRow!.id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  expect(
    (await admin.query(api.classCancellations.listForCourse, { courseId }))?.bookings.map(
      (booking) => booking.status,
    ),
  ).toEqual(["paid"]);
  expect(await admin.query(api.classCancellations.listForCourse, { courseId: "nope" })).toBeNull();

  const token = await admin.mutation(api.calendarFeed.rotate, {});
  const feed = await t.query(api.calendarFeed.courses, { token });
  expect(feed?.[0]?.cancelledClasses.map((cls) => [cls.sessionId, cls.date])).toEqual([
    ["tue", "2027-01-26"],
    ["thu", "2027-01-28"],
  ]);
});

test("a single class cancelled can't be booked, even without a limit, and its bookings have nothing left to pay", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: null, weeks: 1 });
  const anna = await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "anna@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  await runDueNow(t);
  expect(
    (await t.query(api.bookings.byToken, { token: anna.accessToken }))?.payment,
  ).not.toBeNull();

  await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, { date: "2027-01-19", message: null }),
  );
  await passUndoWindow(t);

  expect(
    await rejectionOf(
      t.mutation(
        api.bookings.start,
        startArgs(courseId, { email: "beth@example.com", locale: "sv", sessionIds: ["tue"] }),
      ),
    ),
  ).toEqual({ code: "BOOKING_REJECTED", fullSessionIds: [], problems: ["SESSION_CANCELLED"] });
  const page = await t.query(api.bookings.byToken, { token: anna.accessToken });
  expect(page?.cancelledClasses).toEqual([
    expect.objectContaining({ date: "2027-01-19", reason: "Jag är sjuk 🤒" }),
  ]);
  expect(page?.payment).toBeNull();
  expect(page?.nothingLeft).toBe(true);
  // A single class has no other classes to go ahead.
  const sent = env.log.find((send) => send.subject.startsWith("Inställt"));
  expect(sent?.text).not.toContain("Dina andra pass");
});

test("only an admin, only a class of a published course that hasn't started, with a reason that fits", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  const visitor = await signedInUser(t, { email: "someone@example.com", isAdmin: false });

  expect(
    await failureOf(visitor.mutation(api.classCancellations.cancel, cancelArgs(courseId, {}))),
  ).toBe("Not authorized");
  expect(await visitor.query(api.classCancellations.listForCourse, { courseId })).toBeNull();
  const refused = async (overrides: Partial<CancelArgs>) =>
    await failureOf(admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, overrides)));
  // Not a Tuesday of the course, past its six weeks, a day it doesn't have, a course that isn't one.
  expect(await refused({ date: "2027-02-03" })).toBe("CLASS_NOT_FOUND");
  expect(await refused({ date: "2027-03-02" })).toBe("CLASS_NOT_FOUND");
  expect(await refused({ sessionId: "fri" })).toBe("CLASS_NOT_FOUND");
  expect(await refused({ courseId: "nope" })).toBe("CLASS_NOT_FOUND");
  expect(await refused({ reason: "   " })).toBe("REASON_INVALID");
  expect(await refused({ reason: "x".repeat(301) })).toBe("REASON_INVALID");
  expect(await refused({ message: "x".repeat(1001) })).toBe("MESSAGE_TOO_LONG");

  // A class that has started (Tuesday 19 January, 10:00 in Malmö) can't be cancelled any more.
  vi.setSystemTime(new Date("2027-01-19T09:00:00.000Z"));
  expect(await refused({ date: "2027-01-19" })).toBe("CLASS_STARTED");
  // Nor one that would start before its minute to take it back is over.
  vi.setSystemTime(new Date("2027-01-19T08:59:30.000Z"));
  expect(await refused({ date: "2027-01-19" })).toBe("CLASS_STARTED");
  vi.setSystemTime(new Date("2027-01-19T08:58:00.000Z"));
  expect(await refused({ date: "2027-01-19", emailParticipants: false })).toBe("done");

  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "draft" } });
  expect(await refused({ date: "2027-01-26" })).toBe("COURSE_NOT_PUBLIC");
});

test("a cancellation the course's dates no longer have is left out everywhere but the admin's list", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, { emailParticipants: false }),
  );
  // Three weeks later: 2 February is no longer one of its Tuesdays.
  await admin.mutation(api.courses.update, { id: courseId, patch: { startDate: "2027-02-09" } });

  expect((await t.query(api.courses.getPublicByRef, { ref: courseId }))?.cancelledClasses).toEqual(
    [],
  );
  const list = await admin.query(api.classCancellations.listForCourse, { courseId });
  expect(list?.cancellations.map((cancellation) => cancellation.matches)).toEqual([false]);
});

test("the README's diagram is the one the machine's rules draw", () => {
  expect(
    readme.includes(drawStateDiagram(classCancellation.manifest)),
    "README.md's classCancellation diagram is out of date: paste drawStateDiagram's output",
  ).toBe(true);
});

test("an email about a cancelled class that can't be found isn't sent: refused as ours, and left out of the list", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "anna@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  await runDueNow(t);
  const [annaRow] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  env.log.length = 0;

  // A class_cancelled email that no cancellation names: nothing to write it from.
  await t.mutation(internal.emailDeliveries.queueEmail, {
    bookingId: annaRow!.id,
    kind: "class_cancelled",
    to: "anna@example.com",
  });
  await runDueNow(t);
  expect(env.log).toEqual([]);
  expect(await cancellationEmails(t)).toEqual([
    expect.objectContaining({ failure: "payload", kind: "rejected" }),
  ]);

  // A cancellation whose email row is gone lists the rest.
  const { cancellationId } = await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, { message: null }),
  );
  await passUndoWindow(t);
  await t.run(async (ctx) => {
    const [link] = await ctx.db
      .query("classCancellationEmails")
      .withIndex("by_cancellationId", (q) => q.eq("cancellationId", cancellationId))
      .collect();
    await ctx.db.delete("bookingEmails", link!.emailId);
  });
  const list = await admin.query(api.classCancellations.listForCourse, { courseId });
  expect(list?.cancellations[0]?.emails).toEqual([]);
});

test("for a minute nothing happens and she can take it back; then it is final, and whoever is booked then is emailed", async () => {
  await using env = setup(acceptsAll);
  vi.stubEnv("SITE_URL", "https://strongbysofie.se");
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "anna@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  await runDueNow(t);
  env.log.length = 0;
  const marks = async () =>
    await t.run(async (ctx) =>
      (await ctx.db.query("cdnPurgeTags").collect()).map((row) => row.tag),
    );
  await t.run(async (ctx) => {
    for (const row of await ctx.db.query("cdnPurgeTags").collect()) {
      await ctx.db.delete("cdnPurgeTags", row._id);
    }
  });
  const publicClasses = async () =>
    (await t.query(api.courses.getPublicByRef, { ref: courseId }))?.cancelledClasses ?? [];

  const first = await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, {}));
  await runDueNow(t);
  // Pending: the admin sees when it becomes final; nobody else sees anything.
  const pending = (await admin.query(api.classCancellations.listForCourse, { courseId }))
    ?.cancellations[0];
  expect((pending?.effectiveAt ?? 0) - (pending?.at ?? 0)).toBe(60_000);
  expect(await publicClasses()).toEqual([]);
  expect(await cancellationEmails(t)).toEqual([]);
  expect(await marks()).toEqual([]);
  // She takes it back: nothing ever happens, and the row stays, out of the list.
  expect(
    await admin.mutation(api.classCancellations.undo, { cancellationId: first.cancellationId }),
  ).toEqual({ outcome: "undone" });
  // A second click: already done, nothing more.
  expect(
    await admin.mutation(api.classCancellations.undo, { cancellationId: first.cancellationId }),
  ).toEqual({ outcome: "already_undone" });
  await advanceTime(t, 2 * UNDO_WINDOW_MS);
  expect(await publicClasses()).toEqual([]);
  expect(await cancellationEmails(t)).toEqual([]);
  expect(await marks()).toEqual([]);
  expect(env.log).toEqual([]);
  expect(
    (await admin.query(api.classCancellations.listForCourse, { courseId }))?.cancellations,
  ).toEqual([]);
  expect(
    await t.run(
      async (ctx) => (await ctx.db.get("classCancellations", first.cancellationId))?.state.kind,
    ),
  ).toBe("undone");

  // Cancelled again: a new row. Someone books during its window, and is emailed too.
  const second = await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, {}));
  expect(second.cancellationId).not.toBe(first.cancellationId);
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "beth@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  await runDueNow(t);
  env.log.length = 0;
  await passUndoWindow(t);
  expect(await publicClasses()).toEqual([
    expect.objectContaining({ date: "2027-02-02", sessionId: "tue" }),
  ]);
  expect((await cancellationEmails(t)).map((email) => email.to).toSorted()).toEqual([
    "anna@example.com",
    "beth@example.com",
  ]);
  expect(await marks()).toContain("courses");
  // Too late now: taking it back changes nothing.
  expect(
    await admin.mutation(api.classCancellations.undo, { cancellationId: second.cancellationId }),
  ).toEqual({ outcome: "too_late" });
  expect(await publicClasses()).toHaveLength(1);
  // Only an admin may take one back.
  const visitor = await signedInUser(t, { email: "someone@example.com", isAdmin: false });
  expect(
    await failureOf(
      visitor.mutation(api.classCancellations.undo, { cancellationId: second.cancellationId }),
    ),
  ).toBe("Not authorized");
});

test("the window is ten seconds on a preview and a minute in production, or when unsure", async () => {
  expect(undoWindowMs("production")).toBe(60_000);
  expect(undoWindowMs(undefined)).toBe(60_000);
  expect(undoWindowMs("preview")).toBe(10_000);

  await using env = setup(acceptsAll);
  vi.stubEnv("VERCEL_ENV", "preview");
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, {}));
  const [pending] =
    (await admin.query(api.classCancellations.listForCourse, { courseId }))?.cancellations ?? [];
  expect((pending?.effectiveAt ?? 0) - (pending?.at ?? 0)).toBe(10_000);
  await advanceTime(t, 11_000);
  expect(
    (await t.query(api.courses.getPublicByRef, { ref: courseId }))?.cancelledClasses,
  ).toHaveLength(1);
});

test("a course deleted, or a class moved off its dates, during the window: nobody is emailed when it passes", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, { email: "anna@example.com", locale: "sv", sessionIds: ["tue"] }),
    ),
  );
  await runDueNow(t);

  // The dates moved three weeks on: 2 February isn't one of its Tuesdays any more.
  await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, {}));
  await admin.mutation(api.courses.update, { id: courseId, patch: { startDate: "2027-02-09" } });
  await passUndoWindow(t);
  expect(await cancellationEmails(t)).toEqual([]);

  // A class of the new dates, then the course deleted.
  await admin.mutation(api.classCancellations.cancel, cancelArgs(courseId, { date: "2027-02-16" }));
  await admin.mutation(api.courses.remove, { id: courseId });
  await passUndoWindow(t);
  expect(await cancellationEmails(t)).toEqual([]);
  expect(
    await t.run(async (ctx) =>
      (await ctx.db.query("classCancellations").collect()).map((row) => row.state.kind),
    ),
  ).toEqual(["cancelled", "cancelled"]);
});

test("a class's emails have their first attempts spaced, so Resend isn't asked for them all at once", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, { spotsPerSession: 8, weeks: 6 });
  for (const email of ["anna@example.com", "beth@example.com", "cleo@example.com"]) {
    await bookedOf(
      t.mutation(
        api.bookings.start,
        startArgs(courseId, { email, locale: "sv", sessionIds: ["tue"] }),
      ),
    );
  }
  await runDueNow(t);
  const { cancellationId } = await admin.mutation(
    api.classCancellations.cancel,
    cancelArgs(courseId, {}),
  );
  const before = await t.run(
    async (ctx) => await ctx.db.system.query("_scheduled_functions").collect(),
  );

  // What the window's end runs, run now: each email's first attempt scheduled after the one before.
  await t.mutation(internal.classCancellations.emailParticipants, {
    cancellationId,
    courseId,
    date: "2027-02-02",
    sessionId: "tue",
  });
  const attempts = await t.run(async (ctx) =>
    (await ctx.db.system.query("_scheduled_functions").collect()).filter(
      (job) =>
        job.name.includes("bookingEmail") && !before.some((earlier) => earlier._id === job._id),
    ),
  );
  const first = Math.min(...attempts.map((job) => job.scheduledTime));
  expect(attempts.map((job) => job.scheduledTime - first).toSorted((a, b) => a - b)).toEqual([
    0,
    CANCELLATION_EMAIL_SPACING_MS,
    2 * CANCELLATION_EMAIL_SPACING_MS,
  ]);
});
