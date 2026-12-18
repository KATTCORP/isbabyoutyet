import { drawStateDiagram } from "@convex-dev/state-machines";
import { advanceTime, listHistoryOf, runAsInternal } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import type { TestConvex as TestConvexOf } from "convex-test";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";
import readme from "../README.md?raw";
import {
  EMAIL_DELIVERY_STATUSES,
  EMAIL_MAX_ATTEMPTS,
  backoffCeilingMs,
} from "../src/emailDeliveries";
import type { EmailDeliveryStatus } from "../src/emailDeliveries";
import { api, components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  EVENT_BY_STATUS,
  SILENT_AFTER_MS,
  STALLED_AFTER_MS,
  bookingEmail,
} from "./bookingEmailMachine";
import type { WebhookStatus } from "./bookingEmailMachine";
import type { BookingEmailState } from "./bookingEmailValidators";
import { confirmationPhase } from "./bookingEmailValidators";
import { notificationConfirmationStatus } from "./emailDeliveries";
import { machines } from "./machines";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents, signedInUser } from "./test.setup";

/**
 * The `bookingEmail` machine: what each event does in each state, which
 * webhook news moves an email along, and its timers. Rows are written
 * straight into a state (as a migration would) and then sent events the way
 * the attempts, the webhook and the timers send them.
 */

type TestConvex = TestConvexOf<typeof schema>;

const WEBHOOK_STATUSES = Object.keys(EVENT_BY_STATUS).filter(
  (status): status is WebhookStatus => status in EVENT_BY_STATUS,
);

/** When the states below got there. */
const AT = 1_000_000;

/** A state Resend has named. */
type Named = Extract<BookingEmailState, { resendId: string }>;

/** `state`, which Resend has named, under the id `resendId`. */
function namedAs(state: BookingEmailState, resendId: string): Named {
  if (!("resendId" in state)) {
    throw new Error(`${state.kind} has no Resend id`);
  }
  return { ...state, resendId };
}

/** A state of each kind, as a row in it would hold it. */
function stateOf(kind: EmailDeliveryStatus, at = AT): BookingEmailState {
  const named: Pick<Named, "at" | "attempts" | "resendId"> = {
    at,
    attempts: 1,
    resendId: `re_${kind}_${at}`,
  };
  switch (kind) {
    case "sending":
      return { at, attempts: 2, kind, staleAt: Number.MAX_SAFE_INTEGER };
    case "retrying":
      return {
        at,
        attempts: 2,
        kind,
        lastProblem: "busy",
        nextAt: Number.MAX_SAFE_INTEGER,
      };
    case "logged":
    case "replaced":
    case "stopped":
      return { at, attempts: 1, kind };
    case "rejected":
      return { at, attempts: 1, failure: "payload", handledAt: null, kind, problem: "refused" };
    case "gave_up":
      return {
        at,
        attempts: EMAIL_MAX_ATTEMPTS,
        handledAt: null,
        kind,
        lastProblem: "busy",
      };
    case "bounced":
    case "complained":
    case "failed":
    case "suppressed":
      return { ...named, handledAt: null, kind, problem: "earlier reason" };
    case "accepted":
    case "sent":
      return { ...named, kind, quietAt: Number.MAX_SAFE_INTEGER };
    case "silent":
    case "delivery_delayed":
    case "delivered":
      return { ...named, kind };
  }
}

/** A test backend with the demo data, fake timers and the logs quiet. */
async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  const quiet = [
    vi.spyOn(console, "log").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
    vi.spyOn(console, "error").mockImplementation(() => {}),
  ];
  const t = convexTest(schema, modules);
  registerComponents(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const booking = await t.run(async (ctx) => await ctx.db.query("bookings").first());
  if (!booking) {
    throw new Error("The seed made no booking");
  }
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  return makeResource({ admin, bookingId: booking._id, t }, () => {
    for (const spy of quiet) {
      spy.mockRestore();
    }
    vi.useRealTimers();
  });
}

/** A confirmation in `state`. */
async function emailIn(
  t: TestConvex,
  opts: { bookingId: Id<"bookings">; state: BookingEmailState },
) {
  return await t.run(
    async (ctx) =>
      await ctx.db.insert("bookingEmails", {
        bookingId: opts.bookingId,
        kind: "confirmation",
        state: opts.state,
        to: "anna@example.com",
      }),
  );
}

async function stateNow(t: TestConvex, id: Id<"bookingEmails">) {
  return await t.run(async (ctx) => (await ctx.db.get("bookingEmails", id))?.state);
}

/**
 * One of each event a caller sends the machine, newer than {@link AT}. The
 * booking machine's (`REPLACED`, and the start events) are in
 * `bookingMachine.test.ts`.
 */
const EVENTS = [
  { type: "EMAIL_REQUESTED" },
  { type: "EMAIL_REQUESTED" },
  { resendId: "re_new", type: "ACCEPTED" },
  { type: "LOGGED" },
  { reason: "Resend busy", retryAfterMs: null, type: "SEND_ATTEMPT_FAILED" },
  { failure: "payload", reason: "Bad subject", type: "SEND_ATTEMPT_REFUSED" },
  ...WEBHOOK_STATUSES.map((status) => ({
    at: AT + 1,
    problem: "newer reason",
    type: EVENT_BY_STATUS[status],
  })),
  { type: "ADMIN_MARKED_HANDLED" },
  { type: "ADMIN_RETRIED" },
] as const;

type EventType = (typeof EVENTS)[number]["type"];

/** What becomes of a row in each state for each event: the state it is in after, or why it was refused. */
const EXPECTED = {
  accepted: {
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    DELIVERED: "delivered",
    DELIVERY_DELAYED: "delivery_delayed",
    FAILED: "failed",
    SENT: "sent",
    SUPPRESSED: "suppressed",
  },
  bounced: {
    ADMIN_MARKED_HANDLED: "bounced",
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
  complained: {
    ADMIN_MARKED_HANDLED: "complained",
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
  delivered: {
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    DELIVERED: "delivered",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
  delivery_delayed: {
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    DELIVERED: "delivered",
    DELIVERY_DELAYED: "delivery_delayed",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
  failed: {
    ADMIN_MARKED_HANDLED: "failed",
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
  gave_up: { ADMIN_MARKED_HANDLED: "gave_up", ADMIN_RETRIED: "sending" },
  logged: {},
  rejected: { ADMIN_MARKED_HANDLED: "rejected", ADMIN_RETRIED: "sending" },
  replaced: {},
  stopped: {},
  // REPLACED comes only from the booking machine (`bookingMachine.test.ts`).
  retrying: {},
  sending: {
    ACCEPTED: "accepted",
    LOGGED: "logged",
    SEND_ATTEMPT_FAILED: "retrying",
    SEND_ATTEMPT_REFUSED: "rejected",
  },
  sent: {
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    DELIVERED: "delivered",
    DELIVERY_DELAYED: "delivery_delayed",
    FAILED: "failed",
    SENT: "sent",
    SUPPRESSED: "suppressed",
  },
  silent: {
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    DELIVERED: "delivered",
    DELIVERY_DELAYED: "delivery_delayed",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
  suppressed: {
    ADMIN_MARKED_HANDLED: "suppressed",
    BOUNCED: "bounced",
    COMPLAINED: "complained",
    FAILED: "failed",
    SUPPRESSED: "suppressed",
  },
} satisfies Record<EmailDeliveryStatus, Partial<Record<EventType, EmailDeliveryStatus>>>;

test("every event in every state: the state it leads to, or refused as one the state doesn't take", async () => {
  await using env = await setup();
  const { admin, bookingId, t } = env;
  const seen: Array<[EmailDeliveryStatus, EventType, string]> = [];
  const expected: Array<[EmailDeliveryStatus, EventType, string]> = [];
  for (const kind of EMAIL_DELIVERY_STATUSES) {
    for (const event of EVENTS) {
      const id = await emailIn(t, { bookingId, state: stateOf(kind) });
      // As an admin, so ADMIN_MARKED_HANDLED passes its role check; with the internal ctx, so the rest may be sent.
      const result = await admin.run(
        async (ctx) =>
          await runAsInternal(machines, ctx, async (inner) =>
            event.type === "ADMIN_MARKED_HANDLED" || event.type === "ADMIN_RETRIED"
              ? await bookingEmail.trySend(inner, id, event)
              : // SAFETY: start events are sent to a born row on purpose, to see them refused.
                await bookingEmail.trySend(inner, id, event as never),
          ),
      );
      const after = await stateNow(t, id);
      seen.push([kind, event.type, result.status === "done" ? (after?.kind ?? "") : result.code]);
      const leadsTo: Partial<Record<EventType, EmailDeliveryStatus>> = EXPECTED[kind];
      expected.push([kind, event.type, leadsTo[event.type] ?? "NOT_ACCEPTED"]);
    }
  }
  expect(seen).toEqual(expected);
  // Nothing to compare against a timer-only state or a final one: none of them takes anything.
  expect(Object.keys(EXPECTED)).toHaveLength(EMAIL_DELIVERY_STATUSES.length);
});

/**
 * The rule before the machine (`supersedes`, removed with it), as an oracle:
 * a status only replaced one of a lower rank, or the same rank from a later
 * event.
 */
const RANK = {
  accepted: 1,
  bounced: 4,
  complained: 4,
  delivered: 3,
  delivery_delayed: 2,
  failed: 4,
  sent: 1,
  suppressed: 4,
} as const satisfies Partial<Record<EmailDeliveryStatus, number>>;

/** The states an email with a Resend id can be in, so a webhook can name it. */
const NAMED_STATES = Object.keys(RANK).filter((kind): kind is keyof typeof RANK => kind in RANK);

test("out of order, repeated or late: a webhook event moves an email exactly when the rule before the machine did", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  for (const kind of NAMED_STATES) {
    for (const status of WEBHOOK_STATUSES) {
      for (const at of [AT - 1, AT, AT + 1]) {
        const id = await emailIn(t, {
          bookingId,
          state: namedAs(stateOf(kind), `re_${kind}_${status}_${at}`),
        });
        const recorded = await t.mutation(internal.emailDeliveries.recordEvent, {
          problem: null,
          resendId: `re_${kind}_${status}_${at}`,
          status,
          statusAt: at,
        });
        const rank = RANK[status] - RANK[kind];
        // But `sent` after `accepted` whenever it comes: Resend's clock and ours differ.
        const expected =
          rank > 0 || (rank === 0 && at > AT) || (kind === "accepted" && status === "sent");
        expect(recorded !== "parked" && recorded.changed, `${kind} + ${status} at ${at - AT}`).toBe(
          expected,
        );
        expect(await stateNow(t, id)).toMatchObject(
          expected
            ? { at, attempts: 1, kind: status, resendId: `re_${kind}_${status}_${at}` }
            : { at: AT, kind },
        );
      }
    }
  }
});

test("a failed attempt waits a jittered exponential time, and the 12th gives up", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  const retried: Array<[number, number]> = [];
  for (let made = 0; made < EMAIL_MAX_ATTEMPTS; made += 1) {
    const id = await emailIn(t, {
      bookingId,
      state: { at: AT, attempts: made, kind: "sending", staleAt: Number.MAX_SAFE_INTEGER },
    });
    await t.run(
      async (ctx) =>
        await runAsInternal(machines, ctx, async (inner) =>
          bookingEmail.send(inner, id, {
            reason: "Resend busy",
            retryAfterMs: null,
            type: "SEND_ATTEMPT_FAILED",
          }),
        ),
    );
    const after = await stateNow(t, id);
    if (made + 1 < EMAIL_MAX_ATTEMPTS) {
      expect(after).toMatchObject({
        attempts: made + 1,
        kind: "retrying",
        lastProblem: "Resend busy",
      });
      retried.push([made + 1, after?.kind === "retrying" ? after.nextAt - after.at : 0]);
    } else {
      expect(after).toMatchObject({
        attempts: EMAIL_MAX_ATTEMPTS,
        handledAt: null,
        kind: "gave_up",
        lastProblem: "Resend busy",
      });
    }
  }
  // Jittered: each wait between 0 and its ceiling (`retryDelayMs`' own tests pin the math).
  expect(retried.map(([attempts]) => attempts)).toEqual(
    Array.from({ length: EMAIL_MAX_ATTEMPTS - 1 }, (_, index) => index + 1),
  );
  for (const [attempts, wait] of retried) {
    expect(wait).toBeGreaterThanOrEqual(0);
    expect(wait).toBeLessThanOrEqual(backoffCeilingMs(attempts));
  }
});

test("the RETRY_DUE timer fires at its time, not before, and the attempt it schedules goes", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  const WAIT = 15_000;
  // Written straight in, as a migration would, so the loop is woken to see its deadline.
  const id = await emailIn(t, {
    bookingId,
    state: {
      at: Date.now(),
      attempts: 1,
      kind: "retrying",
      lastProblem: "busy",
      nextAt: Date.now() + WAIT,
    },
  });
  await t.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) => machines.wakeTimerLoop(inner)),
  );

  await advanceTime(t, WAIT - 1000);
  expect(await stateNow(t, id)).toMatchObject({ attempts: 1, kind: "retrying" });
  await advanceTime(t, 2000);
  // The fake sender takes it, and its webhook says it was sent a second later.
  expect(await stateNow(t, id)).toMatchObject({ attempts: 2, kind: "sent" });
  const history = await listHistoryOf(t, components.stateMachines, "bookingEmail", id);
  const steps = history.filter((fact) => fact.kind === "step");
  expect(steps.map((fact) => [fact.event, fact.from, fact.to])).toEqual([
    ["RETRY_DUE", "retrying", "sending"],
    ["ACCEPTED", "sending", "accepted"],
    ["SENT", "accepted", "sent"],
  ]);
});

test("an attempt that never answers gets ATTEMPT_STALLED after 15 minutes, which tries it again", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  // Born as `EMAIL_REQUESTED` makes it, whose scheduled attempt then died before it answered.
  const id = await t.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) => {
        const created = await bookingEmail.create(
          inner,
          { bookingId, kind: "confirmation", to: "anna@example.com" },
          { type: "EMAIL_REQUESTED" },
        );
        return created.id;
      }),
  );
  await t.run(async (ctx) => {
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) {
      await ctx.scheduler.cancel(job._id);
    }
  });

  await advanceTime(t, STALLED_AFTER_MS - 1000);
  expect(await stateNow(t, id)).toMatchObject({ attempts: 0, kind: "sending" });
  await advanceTime(t, 2000);
  // The retried attempt went: the fake sender took it.
  expect(await stateNow(t, id)).toMatchObject({ attempts: 1, kind: "accepted" });
  // And its webhook events settle it, delivered.
  await advanceTime(t, 5000);
  expect(await stateNow(t, id)).toMatchObject({ attempts: 1, kind: "delivered" });
  const history = await listHistoryOf(t, components.stateMachines, "bookingEmail", id);
  // Its steps; telling its booking (paid already) comes after, ignored.
  const steps = history.filter((fact) => fact.kind === "step");
  expect(steps.map((fact) => [fact.event, fact.from, fact.to])).toEqual([
    ["EMAIL_REQUESTED", "start", "sending"],
    ["ATTEMPT_STALLED", "sending", "sending"],
    ["ACCEPTED", "sending", "accepted"],
    ["SENT", "accepted", "sent"],
    ["DELIVERED", "sent", "delivered"],
  ]);
});

test("a second problem keeps the first one's reason when it gives none, and stays handled", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  const id = await emailIn(t, {
    bookingId,
    state: {
      at: 2000,
      attempts: 1,
      handledAt: 2500,
      kind: "bounced",
      problem: "Mailbox full",
      resendId: "re_bounced",
    },
  });

  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: "re_bounced",
    status: "complained",
    statusAt: 3000,
  });

  expect(await stateNow(t, id)).toEqual({
    at: 3000,
    attempts: 1,
    handledAt: 2500,
    kind: "complained",
    problem: "Mailbox full",
    resendId: "re_bounced",
  });
});

test("only an admin marks a problem handled, once, and never an email that arrived", async () => {
  await using env = await setup();
  const { admin, bookingId, t } = env;
  const visitor = await signedInUser(t, { email: "anna@example.com", isAdmin: false });
  const gaveUp = await emailIn(t, { bookingId, state: stateOf("gave_up") });
  const delivered = await emailIn(t, { bookingId, state: stateOf("delivered") });

  await expect(visitor.mutation(api.bookings.dismissEmailProblem, { id: gaveUp })).rejects.toThrow(
    "Not authorized",
  );
  await admin.mutation(api.bookings.dismissEmailProblem, { id: gaveUp });
  const handled = await stateNow(t, gaveUp);
  expect(handled).toMatchObject({ handledAt: expect.any(Number), kind: "gave_up" });
  // Again, and on a delivered email: refused by the machine, so nothing changes.
  await admin.mutation(api.bookings.dismissEmailProblem, { id: gaveUp });
  await admin.mutation(api.bookings.dismissEmailProblem, { id: delivered });
  expect(await stateNow(t, gaveUp)).toEqual(handled);
  expect(await stateNow(t, delivered)).toEqual(stateOf("delivered"));
});

test("a problem whose booking is gone isn't listed, and dismissing an email that is gone does nothing", async () => {
  await using env = await setup();
  const { admin, bookingId, t } = env;
  const before = await admin.query(api.bookings.emailProblems, {});
  const gone = await emailIn(t, { bookingId, state: stateOf("bounced") });
  const removed = await emailIn(t, { bookingId, state: stateOf("rejected") });
  await t.run(async (ctx) => {
    // Never done by the app: bookings are only removed before they are confirmed.
    await ctx.db.delete("bookings", bookingId);
    await ctx.db.delete("bookingEmails", removed);
  });

  expect(await admin.query(api.bookings.emailProblems, {})).toEqual(
    (before ?? []).filter((problem) => problem.bookingId !== bookingId),
  );
  await admin.mutation(api.bookings.dismissEmailProblem, { id: removed });
  expect(await stateNow(t, gone)).toEqual(stateOf("bounced"));
});

test("an attempt's outcome for an email that is gone changes nothing", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  const id = await emailIn(t, { bookingId, state: stateOf("sending") });
  await t.run(async (ctx) => {
    await ctx.db.delete("bookingEmails", id);
  });

  expect(
    await t.mutation(internal.emailDeliveries.recordAttempt, {
      deliveryId: id,
      outcome: { resendId: "re_gone", result: "accepted" },
    }),
  ).toBeNull();
  expect(await t.run(async (ctx) => await ctx.db.get("bookingEmails", id))).toBeNull();
});

test("a replaced confirmation reads as still on its way: the newer one answers for the booking", () => {
  expect(confirmationPhase(stateOf("replaced"))).toBe("sending");
  // A booking from before confirmations were rows (its notification left scheduled by a deploy): sent.
  expect(notificationConfirmationStatus(null)).toBe("sent");
});

test("a webhook silent for 2 minutes: sent, as far as anyone knows, logged as an error; a later event still counts", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  using errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const id = await emailIn(t, {
    bookingId,
    state: {
      at: Date.now(),
      attempts: 1,
      kind: "accepted",
      quietAt: Date.now() + SILENT_AFTER_MS,
      resendId: "re_quiet",
    },
  });
  await t.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) => machines.wakeTimerLoop(inner)),
  );

  await advanceTime(t, SILENT_AFTER_MS - 1000);
  expect(await stateNow(t, id)).toMatchObject({ kind: "accepted" });
  await advanceTime(t, 2000);
  const silent = await stateNow(t, id);
  expect(silent).toMatchObject({ kind: "silent", resendId: "re_quiet" });
  expect(silent && confirmationPhase(silent)).toBe("sent");
  expect(errors).toHaveBeenCalledWith("email.webhook_silent", {
    email: "confirmation",
    reference: expect.any(String),
    silentForMs: SILENT_AFTER_MS,
  });

  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: "re_quiet",
    status: "delivered",
    statusAt: Date.now(),
  });
  expect(await stateNow(t, id)).toMatchObject({ kind: "delivered" });
});

test("each step an email takes is kept in its history", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  const id = await t.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) => {
        const created = await bookingEmail.create(
          inner,
          { bookingId, kind: "confirmation", to: "anna@example.com" },
          { type: "EMAIL_REQUESTED" },
        );
        return created.id;
      }),
  );
  await t.mutation(internal.emailDeliveries.recordAttempt, {
    deliveryId: id,
    outcome: { resendId: "re_receipt", result: "accepted" },
  });
  for (const [status, at] of [
    ["sent", Date.now() + 1000],
    ["delivered", Date.now() + 3000],
    // Late, so refused: not a step.
    ["sent", Date.now() + 2000],
  ] as const) {
    await t.mutation(internal.emailDeliveries.recordEvent, {
      problem: null,
      resendId: "re_receipt",
      status,
      statusAt: at,
    });
  }

  const history = await listHistoryOf(t, components.stateMachines, "bookingEmail", id);
  expect(history.map((fact) => [fact.kind, fact.event, fact.from, fact.to, fact.by])).toEqual([
    ["step", "EMAIL_REQUESTED", "start", "sending", "server"],
    ["step", "ACCEPTED", "sending", "accepted", "server"],
    ["step", "SENT", "accepted", "sent", "server"],
    ["step", "DELIVERED", "sent", "delivered", "server"],
    // It told its booking's admin notice, which went long ago, so took no notice.
    ["ignored", "DELIVERED", "sent", "delivered", "server"],
  ]);
  expect(history.at(-1)?.reasons).toEqual([
    expect.stringContaining("refused CONFIRMATION_SETTLED: sent is final"),
  ]);
});

test("code outside the machine can't write an email's state", async () => {
  await using env = await setup();
  const { bookingId, t } = env;
  const id = await emailIn(t, { bookingId, state: stateOf("accepted") });

  // A raw write, as a mistake would make it.
  // SAFETY: the types refuse a write to `state`; the point is that the db refuses it too.
  const write = { state: stateOf("delivered") } as never;
  const caught = await t.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) =>
        // `null` when the write went through.
        inner.db.patch("bookingEmails", id, write).then(
          () => null,
          (error: ConvexError<{ code: string }>) => error.data.code,
        ),
      ),
  );

  expect(caught).toBe("STATE_WRITE_OUTSIDE_MACHINE");
  expect(await stateNow(t, id)).toEqual(stateOf("accepted"));
});

test("the README's diagram is the one the machine's rules draw", () => {
  const drawn = drawStateDiagram(bookingEmail.manifest);
  expect(
    readme.includes(drawn),
    "README.md's full bookingEmail diagram is out of date: paste drawStateDiagram's output",
  ).toBe(true);
});
