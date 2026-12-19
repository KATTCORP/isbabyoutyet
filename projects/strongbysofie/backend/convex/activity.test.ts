import { convexTest } from "convex-test";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";
import { DEMO_BOOKINGS } from "../src/demoData";
import { api, components, internal } from "./_generated/api";
import { ACTIVITY_PAGE_BOOKINGS } from "./activity";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents, signedInUser } from "./test.setup";

/**
 * The admin's activity log and diagrams, over the demo seed, whose bookings
 * and emails carry the history their steps would have left.
 */
async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("VERCEL_ENV", "preview");
  const quiet = vi.spyOn(console, "log").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  return makeResource({ admin, t }, () => {
    quiet.mockRestore();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

const EVERYTHING = {
  before: null,
  machine: null,
  problemsOnly: false,
  reference: null,
} as const satisfies FunctionArgs<typeof api.activity.list>;

/** A demo booking's reference, by where it is in `DEMO_BOOKINGS`. */
async function referenceOf(env: Awaited<ReturnType<typeof setup>>, index: number) {
  const rows = await env.t.run(async (ctx) => await ctx.db.query("bookings").collect());
  const demo = DEMO_BOOKINGS[index];
  const row = rows.find(
    (candidate) =>
      candidate.participant.nameParts.kind === "firstAndLast" &&
      candidate.participant.nameParts.firstName === demo?.firstName &&
      candidate.participant.nameParts.lastName === demo?.lastName,
  );
  if (!row) {
    throw new Error(`expected demo booking ${index}`);
  }
  return row.reference;
}

test("only admins read the log and the diagrams", async () => {
  await using env = await setup();
  const visitor = await signedInUser(env.t, { email: "visitor@example.com", isAdmin: false });
  expect(await visitor.query(api.activity.list, EVERYTHING)).toBeNull();
  expect(await env.t.query(api.activity.list, EVERYTHING)).toBeNull();
  expect(await visitor.query(api.activity.diagrams, { reference: "X" })).toBeNull();
});

test("the log pages by booking, newest booked first, and carries no personal data", async () => {
  await using env = await setup();
  const first = await env.admin.query(api.activity.list, EVERYTHING);
  const references = new Set(first?.rows.map((row) => row.reference));
  expect(references.size).toBe(ACTIVITY_PAGE_BOOKINGS);
  expect(first?.nextBefore).toEqual(expect.any(Number));
  const second = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    before: first?.nextBefore ?? null,
  });
  const later = new Set(second?.rows.map((row) => row.reference));
  expect([...later].filter((reference) => references.has(reference))).toEqual([]);
  // Who booked is never in it: no address, no name.
  const text = JSON.stringify([first, second]);
  expect(text).not.toContain("@");
  for (const demo of DEMO_BOOKINGS) {
    expect(text).not.toContain(demo.lastName);
  }
});

test("one booking's log is every step of it and its emails; problems only are what went wrong", async () => {
  await using env = await setup();
  // Both paid with Swish; Petra's confirmation bounced, Saga's is being retried (`DEMO_CONFIRMATION_TROUBLE`).
  const petra = await referenceOf(env, 15);
  const saga = await referenceOf(env, 17);
  const log = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    reference: petra.toLowerCase(),
  });
  expect(
    log?.rows
      .map((row) => [row.machine, row.email, row.event, row.from, row.to, row.by])
      .toReversed(),
  ).toEqual(
    expect.arrayContaining([
      ["booking", null, "PARTICIPANT_BOOKED", "start", "requestingPayment", "participant"],
      ["booking", null, "SWISH_REPORTED_PAID", "awaitingPayment", "paid", "server"],
      ["adminNotice", null, "PARTICIPANT_BOOKED", "start", "awaitingPayment", "participant"],
      ["adminNotice", null, "PAYMENT_CONFIRMED", "awaitingPayment", "pending", "booking"],
      ["bookingEmail", "confirmation", "CONFIRMATION_REQUESTED", "start", "sending", "booking"],
      ["bookingEmail", "confirmation", "BOUNCED", "accepted", "bounced", "server"],
      ["adminNotice", null, "CONFIRMATION_SETTLED", "pending", "sent", "bookingEmail"],
    ]),
  );
  expect(log?.nextBefore).toBeNull();

  const problems = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    problemsOnly: true,
    reference: saga,
  });
  expect(problems?.rows.map((row) => row.event)).toEqual([
    "SEND_ATTEMPT_FAILED",
    "SEND_ATTEMPT_FAILED",
    "SEND_ATTEMPT_FAILED",
  ]);
  const bookingsOnly = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    machine: "booking",
    reference: saga,
  });
  expect(bookingsOnly?.rows.map((row) => [row.event, row.by])).toEqual([
    ["SWISH_REPORTED_PAID", "server"],
    ["SWISH_REQUEST_CREATED", "server"],
    ["PARTICIPANT_BOOKED", "participant"],
  ]);
  const noticeOnly = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    machine: "adminNotice",
    reference: saga,
  });
  expect(noticeOnly?.rows.map((row) => [row.event, row.by])).toEqual([
    ["SETTLE_DEADLINE_PASSED", "timer"],
    ["PAYMENT_CONFIRMED", "booking"],
    ["PARTICIPANT_BOOKED", "participant"],
  ]);
  expect(await env.admin.query(api.activity.list, { ...EVERYTHING, reference: "NOPE42" })).toEqual({
    nextBefore: null,
    rows: [],
  });
});

test("a step whose link the other machine ignored is one row, no problem, noting what was ignored", async () => {
  await using env = await setup();
  // Maja's booking is invoiced (legacy `reserved`) and her admin notice already sent: marking
  // her paid tells the notice HANDLED_BY_ADMIN, which it refuses (a link declared `onRefused: "ignore"`).
  const maja = await referenceOf(env, 12);
  const bookingId = await env.t.run(
    async (ctx) =>
      (
        await ctx.db
          .query("bookings")
          .withIndex("by_reference", (q) => q.eq("reference", maja))
          .unique()
      )?._id,
  );
  if (!bookingId) {
    throw new Error("expected Maja's booking");
  }
  await env.admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "swish",
    paidOn: "2027-01-12",
  });
  const log = await env.admin.query(api.activity.list, { ...EVERYTHING, reference: maja });
  const paid = log?.rows.filter((row) => row.event === "ADMIN_MARKED_PAID");
  expect(paid).toEqual([
    expect.objectContaining({
      from: "reserved",
      ignored: ["adminNotice refused HANDLED_BY_ADMIN: sent is final. Nothing more can happen."],
      kind: "step",
      machine: "booking",
      problem: false,
      to: "paid",
    }),
  ]);
  const problems = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    problemsOnly: true,
    reference: maja,
  });
  expect(problems?.rows.map((row) => row.event)).not.toContain("ADMIN_MARKED_PAID");
});

test("a booking's diagrams: each machine drawn from its rules, where it is, and the path it took", async () => {
  await using env = await setup();
  const saga = await referenceOf(env, 17);
  const drawn = await env.admin.query(api.activity.diagrams, { reference: saga });
  expect(drawn?.booking.current).toBe("paid");
  expect(drawn?.booking.path.map((step) => [step.event, step.from, step.to])).toEqual([
    ["PARTICIPANT_BOOKED", "start", "requestingPayment"],
    ["SWISH_REQUEST_CREATED", "requestingPayment", "awaitingPayment"],
    ["SWISH_REPORTED_PAID", "awaitingPayment", "paid"],
  ]);
  expect(drawn?.booking.source).toMatch(/^stateDiagram-v2/);
  expect(drawn?.adminNotice.current).toBe("sent");
  expect(drawn?.adminNotice.path.map((step) => [step.event, step.from, step.to])).toEqual([
    ["PARTICIPANT_BOOKED", "start", "awaitingPayment"],
    ["PAYMENT_CONFIRMED", "awaitingPayment", "pending"],
    ["SETTLE_DEADLINE_PASSED", "pending", "sent"],
  ]);
  expect(drawn?.adminNotice.source).toContain("pending --> skipped");
  expect(drawn?.emails.map((email) => [email.kind, email.current, email.path.length])).toEqual([
    ["confirmation", "retrying", 6],
  ]);
  expect(await env.admin.query(api.activity.diagrams, { reference: "NOPE42" })).toBeNull();
});

test("paging never skips a booking, even ones made in the same millisecond", async () => {
  await using env = await setup();
  // Every booking made at the same moment: a page boundary by `createdAt` would lose the rest.
  await env.t.run(async (ctx) => {
    for (const booking of await ctx.db.query("bookings").collect()) {
      await ctx.db.patch("bookings", booking._id, { createdAt: 1 });
    }
  });
  const seen: Array<string> = [];
  let before: number | null = null;
  do {
    const page: FunctionReturnType<typeof api.activity.list> = await env.admin.query(
      api.activity.list,
      { ...EVERYTHING, before },
    );
    seen.push(...new Set(page?.rows.map((row) => row.reference)));
    before = page?.nextBefore ?? null;
  } while (before !== null);
  // Each booking once, and every one of them.
  expect(new Set(seen).size).toBe(seen.length);
  expect(seen).toHaveLength(DEMO_BOOKINGS.length);
});

test("history from before the events were named as facts reads with today's names", async () => {
  await using env = await setup();
  const saga = await referenceOf(env, 17);
  const id = await env.t.run(async (ctx) => {
    const row = await ctx.db
      .query("bookings")
      .withIndex("by_reference", (q) => q.eq("reference", saga))
      .unique();
    await ctx.runMutation(components.stateMachines.lib.record, {
      facts: [
        {
          by: "admin",
          event: "MARK_PAID",
          from: "reserved",
          kind: "step",
          machine: "booking",
          reasons: [],
          subject: row?._id ?? "",
          to: "paid",
        },
        // Named before an email could be given on the page of a booking made without one.
        {
          by: "participant",
          event: "PARTICIPANT_CHANGED_EMAIL",
          from: "paid",
          kind: "step",
          machine: "booking",
          reasons: [],
          subject: row?._id ?? "",
          to: "paid",
        },
      ],
    });
    return row?._id;
  });
  expect(id).toBeDefined();
  const log = await env.admin.query(api.activity.list, {
    ...EVERYTHING,
    machine: "booking",
    reference: saga,
  });
  const events = log?.rows.map((row) => row.event);
  expect(events).toContain("ADMIN_MARKED_PAID");
  expect(events).toContain("PARTICIPANT_GAVE_EMAIL");
  expect(events).not.toContain("MARK_PAID");
  expect(events).not.toContain("PARTICIPANT_CHANGED_EMAIL");
});
