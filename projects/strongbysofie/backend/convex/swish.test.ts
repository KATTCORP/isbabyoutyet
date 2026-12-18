import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, it, vi } from "vitest";
import { FAKE_PAID_AFTER_MS } from "../src/swish/client";
import { SWISH_CALLBACK_PATH } from "../src/swish/paymentRequest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  bookedOf,
  keepAppIdsApart,
  modules,
  registerComponents,
  saveDemoSeller,
  signedInUser,
} from "./test.setup";

/**
 * Swish's side of a booking (`swish.ts`): the callback route, which is only a
 * hint to read the request back, and the request and checks against the
 * fake Swish (`SWISH_API_URL=fake`), which pays three seconds after a
 * request. The booking machine's rules are `bookingMachine.test.ts`'s.
 */
async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  const quiet = [
    vi.spyOn(console, "log").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
  ];
  const t = convexTest(schema, modules);
  registerComponents(t);
  await keepAppIdsApart(t);
  await saveDemoSeller(t);
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const courseId = await admin.mutation(api.courses.create, {
    course: {
      kind: "tjejtraning",
      prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
      sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
      slug: null,
      spotsPerSession: null,
      startDate: "2027-01-19",
      status: "open",
      summary: { en: "Six weeks.", sv: "Sex veckor." },
      title: { en: "Women's muay thai", sv: "Tjejpasset" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
  });
  return makeResource({ courseId, t }, () => {
    for (const spy of quiet) {
      spy.mockRestore();
    }
    vi.useRealTimers();
  });
}

type TestConvex = Awaited<ReturnType<typeof setup>>["t"];

function startArgs(courseId: string): FunctionArgs<typeof api.bookings.start> {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      contact: { kind: "none" },
      firstName: "Anna",
      lastName: "Andersson",
      personalNumber: "18900101-9802",
    },
    sessionIds: ["tue"],
  };
}

/** Runs what is due within `ms`, a second at a time. */
async function runFor(t: TestConvex, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 1000) {
    vi.advanceTimersByTime(1000);
    await t.finishInProgressScheduledFunctions();
  }
}

/** Cancels the scheduled checks: only a callback reads the request back then. */
async function cancelChecks(t: TestConvex) {
  await t.run(async (ctx) => {
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) {
      if (job.name.startsWith("swish") && job.state.kind === "pending") {
        await ctx.scheduler.cancel(job._id);
      }
    }
  });
}

async function bookingOf(t: TestConvex, reference: string) {
  const row = await t.run(
    async (ctx) =>
      await ctx.db
        .query("bookings")
        .withIndex("by_reference", (q) => q.eq("reference", reference))
        .unique(),
  );
  if (!row) {
    throw new Error("expected the booking");
  }
  return row;
}

async function instructionIdOf(t: TestConvex, id: Id<"bookings">) {
  const state = (await t.run(async (ctx) => await ctx.db.get("bookings", id)))?.state;
  if (!state || !("instructionId" in state)) {
    throw new Error("expected a Swish request");
  }
  return state.instructionId;
}

it("the request goes to the saved Swish number, for the course's price, marked with the reference", async () => {
  await using env = await setup();
  const t = env.t;
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(env.courseId)));
  const row = await bookingOf(t, booked.reference);
  expect(
    await t.query(internal.swish.requestContext, {
      bookingId: row._id,
      instructionId: await instructionIdOf(t, row._id),
    }),
  ).toEqual({
    amountSek: 1200,
    courseTitle: "Tjejpasset",
    payeeAlias: "1234679304",
    reference: booked.reference,
    request: { kind: "sending" },
  });
  // Another request id names nothing.
  expect(
    await t.query(internal.swish.requestContext, { bookingId: row._id, instructionId: "OTHER" }),
  ).toBeNull();
});

it("a callback is only a hint: the request is read back, and the body's own word is never taken", async () => {
  await using env = await setup();
  const t = env.t;
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(env.courseId)));
  const id = (await bookingOf(t, booked.reference))._id;
  await runFor(t, 1000);
  await cancelChecks(t);
  const instructionId = await instructionIdOf(t, id);
  const callback = async (body: string) =>
    await t.fetch(SWISH_CALLBACK_PATH, { body, method: "POST" });

  // It says PAID, for a lot less: the fake Swish hasn't been paid yet, so nothing changes.
  const lying = await callback(
    JSON.stringify({ amount: "1.00", id: instructionId, status: "PAID" }),
  );
  expect(lying.status).toBe(200);
  await runFor(t, 1000);
  expect((await bookingOf(t, booked.reference)).state.kind).toBe("awaitingPayment");

  // Once Swish has it paid, a callback has it read back, and it is paid.
  vi.advanceTimersByTime(FAKE_PAID_AFTER_MS);
  expect((await callback(JSON.stringify({ id: instructionId.toLowerCase() }))).status).toBe(200);
  await runFor(t, 1000);
  expect((await bookingOf(t, booked.reference)).state).toMatchObject({
    kind: "paid",
    receipt: { amountSek: 1200, payment: { method: "swish" } },
  });

  // A body without a request id is refused; one no booking holds is answered and ignored.
  expect((await callback("not json")).status).toBe(400);
  expect((await callback(JSON.stringify({ status: "PAID" }))).status).toBe(400);
  expect((await callback(JSON.stringify({ id: "F".repeat(32) }))).status).toBe(200);
});

it("a request that ran out is still read back: a late PAID confirms the booking", async () => {
  await using env = await setup();
  const t = env.t;
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(env.courseId)));
  const id = (await bookingOf(t, booked.reference))._id;
  const instructionId = await instructionIdOf(t, id);
  // Swish never answered the request before the window passed.
  await cancelChecks(t);
  vi.advanceTimersByTime(4 * 60_000 + 1000);
  await runFor(t, 1000);
  expect((await bookingOf(t, booked.reference)).state.kind).toBe("expired");
  // Its callback comes late, and the read-back finds it paid (the fake pays three seconds on).
  vi.advanceTimersByTime(FAKE_PAID_AFTER_MS);
  await t.fetch(SWISH_CALLBACK_PATH, {
    body: JSON.stringify({ id: instructionId }),
    method: "POST",
  });
  await runFor(t, 1000);
  expect((await bookingOf(t, booked.reference)).state).toMatchObject({ kind: "paid" });
});

it("a check or a request for a booking that no longer holds the request does nothing", async () => {
  await using env = await setup();
  const t = env.t;
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(env.courseId)));
  const id = (await bookingOf(t, booked.reference))._id;
  const instructionId = await instructionIdOf(t, id);
  await cancelChecks(t);
  // Swish's request never came back before Sofie cancelled it.
  const admin = await signedInUser(t, { email: "kollega@example.com", isAdmin: true });
  await admin.mutation(api.bookings.cancel, { bookingId: id });
  await t.action(internal.swish.requestPayment, { bookingId: id, instructionId });
  await t.action(internal.swish.checkPayment, { bookingId: id, instructionId });
  expect((await bookingOf(t, booked.reference)).state.kind).toBe("cancelled");
});
