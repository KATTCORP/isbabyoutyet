import { advanceTime } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { TEST_ADDRESSES, testAddress } from "../src/testAddresses";
import type { TestAddressName } from "../src/testAddresses";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  bookedOf,
  keepAppIdsApart,
  modules,
  payBooking,
  registerComponents,
  saveDemoSeller,
  signedInUser,
} from "./test.setup";

/**
 * The fake sender on a preview backend (no Resend key), on a fake clock:
 * each test address takes the confirmation through the same states a real
 * email would, and nothing ever reaches Resend (`fetch` fails the test).
 */
async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("RESEND_API_KEY", "");
  const fetchMock = vi.fn<typeof fetch>(async () => {
    throw new Error("the fake sender must never call out");
  });
  vi.stubGlobal("fetch", fetchMock);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const quiet = [
    vi.spyOn(console, "log").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
    errors,
  ];
  // The backoff's jitter at its middle: a failed first try is tried again after 30 seconds.
  const jitter = vi.spyOn(Math, "random").mockReturnValue(0.5);
  const t = convexTest(schema, modules);
  registerComponents(t);
  await keepAppIdsApart(t);
  return makeResource({ errors, fetchMock, t }, () => {
    for (const spy of quiet) {
      spy.mockRestore();
    }
    jitter.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = Awaited<ReturnType<typeof setup>>["t"];

/** Books with `email` and pays the booking with Swish: its confirmation is queued from then. */
async function bookAs(t: TestConvex, email: string) {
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
  const booked = await bookedOf(
    t.mutation(api.bookings.start, {
      acceptedResponsibility: true,
      acceptedTerms: true,
      courseId,
      details: { babyAge: null, health: "", instagramHandle: null },
      locale: "sv",
      participant: {
        address: { city: "Malmö", postalCode: "21134", street: "Exempelgatan 1" },
        contact: { email, kind: "email" },
        firstName: "Test",
        lastName: "Testsson",
        // From Skatteverket's published test numbers; nobody's.
        personalNumber: "18900101-9802",
      },
      sessionIds: ["tue"],
    }),
  );
  await payBooking(t, booked.reference);
  return booked;
}

async function confirmation(t: TestConvex) {
  const row = await t.run(
    async (ctx) =>
      await ctx.db
        .query("bookingEmails")
        .filter((q) => q.eq(q.field("kind"), "confirmation"))
        .first(),
  );
  if (!row) {
    throw new Error("expected the confirmation");
  }
  return row;
}

/** The confirmation's status at each of `seconds` after the booking was paid. */
async function timeline(t: TestConvex, seconds: ReadonlyArray<number>) {
  const statuses: Array<[number, string]> = [];
  let now = 0;
  for (const second of seconds) {
    await advanceTime(t, (second - now) * 1000);
    now = second;
    statuses.push([second, (await confirmation(t)).state.kind]);
  }
  return statuses;
}

const TIMELINES = {
  bounced: [
    [0.5, "accepted"],
    [2, "sent"],
    [5, "bounced"],
  ],
  complained: [
    [2, "sent"],
    [4, "delivered"],
    [7, "complained"],
  ],
  delayed: [
    [2, "sent"],
    [4, "delivery_delayed"],
    [19, "delivery_delayed"],
    [21, "delivered"],
  ],
  delivered: [
    [0.5, "accepted"],
    [2, "sent"],
    [4, "delivered"],
  ],
  // Resend sends nothing to an address on its suppression list: straight to `suppressed`.
  suppressed: [
    [0.5, "accepted"],
    [2, "suppressed"],
  ],
  // Its first try times out (`transient`); the retry, 30 seconds on, goes.
  flaky: [
    [0.5, "retrying"],
    [29, "retrying"],
    [31, "accepted"],
    [35, "delivered"],
  ],
  // Refused at once, for the address: the booking's page offers to fix it.
  rejected: [[0.5, "rejected"]],
  // No webhook: `silent` after 2 minutes, as on a deployment without one.
  silent: [
    [60, "accepted"],
    [121, "silent"],
  ],
} as const satisfies Record<TestAddressName, ReadonlyArray<readonly [number, string]>>;

test.each(TEST_ADDRESSES.map((testCase) => [testCase.name, testCase] as const))(
  "%s: the confirmation goes the way its test address says, and nothing reaches Resend",
  async (name, testCase) => {
    await using env = await setup();
    const t = env.t;
    await bookAs(t, testAddress(testCase, "k3f9"));

    const expected: ReadonlyArray<readonly [number, string]> = TIMELINES[name];
    expect(
      await timeline(
        t,
        expected.map(([second]) => second),
      ),
    ).toEqual(expected);
    expect(env.fetchMock).not.toHaveBeenCalled();
  },
);

test("a fake bounce carries a reason, and the page asks for another address as for a real one", async () => {
  await using env = await setup();
  const t = env.t;
  const bounced = await bookAs(t, "bounced+a1b2@resend.dev");
  await advanceTime(t, 5000);

  expect((await confirmation(t)).state).toMatchObject({
    kind: "bounced",
    problem: expect.stringContaining("Permanent/General"),
    resendId: expect.stringMatching(/^fake_/u),
  });
  const page = await t.query(api.bookings.byToken, { token: bounced.accessToken });
  expect(page).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { confirmation: "undelivered", kind: "email" } },
  });
  // Logged as a real webhook's bounce is (`resendWebhook.ts`): an error, by reference, no address.
  const notDelivered = env.errors.mock.calls.filter(
    ([line]) => line === "booking.email_not_delivered",
  );
  expect(notDelivered).toEqual([
    [
      "booking.email_not_delivered",
      {
        changed: true,
        email: "confirmation",
        reference: bounced.reference,
        resendId: expect.stringMatching(/^fake_/u),
        type: "email.bounced",
      },
    ],
  ]);
  expect(JSON.stringify(notDelivered)).not.toContain("@");
});

test("a refused test address is a recipient failure, and the page asks for another address", async () => {
  await using env = await setup();
  const t = env.t;
  const booked = await bookAs(t, "delivered+reject+a1b2@resend.dev");
  await advanceTime(t, 1000);

  expect((await confirmation(t)).state).toMatchObject({ failure: "recipient", kind: "rejected" });
  const page = await t.query(api.bookings.byToken, { token: booked.accessToken });
  expect(page).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { confirmation: "undelivered", kind: "email" } },
  });
});

test("a label works on any address: a +delay one is delayed, then delivered", async () => {
  await using env = await setup();
  const t = env.t;
  await bookAs(t, "anna+delay@example.com");

  expect(await timeline(t, [4, 21])).toEqual([
    [4, "delivery_delayed"],
    [21, "delivered"],
  ]);
});

test("a fake event that comes before its attempt is recorded is parked, then replayed", async () => {
  await using env = await setup();
  const t = env.t;
  await bookAs(t, "anna@example.com");
  // The paid booking's first attempt is scheduled but hasn't run: the confirmation is still `sending`.
  const sending = await confirmation(t);
  expect(sending.state.kind).toBe("sending");

  await t.action(internal.resendWebhook.receiveFakeEvent, {
    problem: null,
    resendId: "fake_early",
    status: "delivered",
  });
  const parked = async () =>
    await t.run(async (ctx) => await ctx.db.query("parkedWebhookEvents").collect());
  expect(await parked()).toMatchObject([{ resendId: "fake_early", status: "delivered" }]);
  expect((await confirmation(t)).state.kind).toBe("sending");

  await t.mutation(internal.emailDeliveries.recordAttempt, {
    deliveryId: sending._id,
    outcome: { resendId: "fake_early", result: "accepted" },
  });
  expect((await confirmation(t)).state).toMatchObject({
    kind: "delivered",
    resendId: "fake_early",
  });
  expect(await parked()).toEqual([]);
});
