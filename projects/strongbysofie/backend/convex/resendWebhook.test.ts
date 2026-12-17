import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { webhookSignature } from "../src/webhookSignature";
import { api } from "./_generated/api";
import { RESEND_WEBHOOK_PATH, forgetLoggedRefusals } from "./resendWebhook";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { bookedOf, modules, registerComponents, signedInUser } from "./test.setup";

/** A made-up signing secret, in Resend's shape (`whsec_` and base64). */
const SECRET = `whsec_${btoa("a test secret, not Resend's")}`;

/** A backend with `secret` as its `RESEND_WEBHOOK_SECRET`, and one booking whose confirmation Resend accepted as `re_anna`. */
async function setup(secret: string | null) {
  forgetLoggedRefusals();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  if (secret !== null) {
    vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);
  }
  const logs = {
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
    log: vi.spyOn(console, "log").mockImplementation(() => {}),
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
  } satisfies Record<string, ReturnType<typeof vi.spyOn>>;
  const t = convexTest(schema, modules);
  registerComponents(t);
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
    t.action(api.bookings.start, {
      acceptedResponsibility: true,
      acceptedTerms: true,
      courseId,
      details: { babyAge: null, health: "", instagramHandle: null },
      locale: "sv",
      participant: {
        address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
        email: "anna@example.com",
        firstName: "Anna",
        lastName: "Andersson",
        // From Skatteverket's published test numbers; nobody's.
        personalNumber: "18900101-9802",
      },
      sessionIds: ["tue"],
    }),
  );
  // A local backend logs the confirmation; give it the id Resend would have.
  await t.run(async (ctx) => {
    const delivery = await ctx.db.query("emailDeliveries").first();
    if (delivery) {
      await ctx.db.patch("emailDeliveries", delivery._id, {
        resendId: "re_anna",
        status: "accepted",
      });
    }
  });
  return makeResource({ admin, booked, courseId, logs, t }, () => {
    for (const spy of Object.values(logs)) {
      spy.mockRestore();
    }
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type Env = Awaited<ReturnType<typeof setup>>;

/** A Resend event about `emailId`, at `at`. */
function event(opts: { at: string; emailId: string; extra?: object; type: string }) {
  return JSON.stringify({
    created_at: opts.at,
    data: {
      created_at: opts.at,
      email_id: opts.emailId,
      from: "Strong by Sofie <hej@strongbysofie.se>",
      subject: "Din bokning",
      to: ["anna@example.com"],
      ...opts.extra,
    },
    type: opts.type,
  });
}

/** Posts `body` to the webhook, signed with `secret` as Resend would sign it `secondsAgo` seconds ago. */
async function post(env: Env, opts: { body: string; secondsAgo?: number; secret?: string }) {
  const id = `msg_${crypto.randomUUID()}`;
  const timestamp = String(Math.floor(Date.now() / 1000) - (opts.secondsAgo ?? 0));
  const signature = await webhookSignature({
    content: `${id}.${timestamp}.${opts.body}`,
    secret: opts.secret ?? SECRET,
  });
  return await env.t.fetch(RESEND_WEBHOOK_PATH, {
    body: opts.body,
    headers: { "svix-id": id, "svix-signature": signature, "svix-timestamp": timestamp },
    method: "POST",
  });
}

async function confirmationStatus(env: Env) {
  const [card] =
    (await env.admin.query(api.bookings.listForCourse, { courseId: env.courseId })) ?? [];
  return card?.emails.find((email) => email.kind === "confirmation");
}

test("a signed event moves the email along, and a late or repeated one changes nothing", async () => {
  await using env = await setup(SECRET);
  const sent = event({ at: "2027-01-12T09:30:01.000Z", emailId: "re_anna", type: "email.sent" });
  const delivered = event({
    at: "2027-01-12T09:30:03.000Z",
    emailId: "re_anna",
    type: "email.delivered",
  });

  expect((await post(env, { body: delivered })).status).toBe(200);
  expect(await confirmationStatus(env)).toMatchObject({
    status: "delivered",
    statusAt: Date.parse("2027-01-12T09:30:03.000Z"),
  });
  // Arriving after "delivered", "sent" is old news; the same event twice is one.
  expect((await post(env, { body: sent })).status).toBe(200);
  expect((await post(env, { body: delivered })).status).toBe(200);
  expect(await confirmationStatus(env)).toMatchObject({ status: "delivered" });
  expect(env.logs.log).toHaveBeenCalledWith("email.webhook_event", {
    changed: true,
    email: "confirmation",
    reference: env.booked.reference,
    resendId: "re_anna",
    type: "email.delivered",
  });
});

test("a bounce is kept with Resend's reason and listed for Sofie", async () => {
  await using env = await setup(SECRET);
  const bounced = event({
    at: "2027-01-12T09:30:05.000Z",
    emailId: "re_anna",
    extra: {
      bounce: {
        message: "The recipient's mail server rejected the message.",
        subType: "General",
        type: "Permanent",
      },
    },
    type: "email.bounced",
  });

  expect((await post(env, { body: bounced })).status).toBe(200);

  const problem = "Permanent/General: The recipient's mail server rejected the message.";
  expect(await confirmationStatus(env)).toMatchObject({ problem, status: "bounced" });
  expect(await env.admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({ kind: "confirmation", problem, reference: env.booked.reference }),
  ]);
  // Logged loudly, by reference: never the address or the subject.
  expect(env.logs.error).toHaveBeenCalledWith("booking.email_not_delivered", {
    changed: true,
    email: "confirmation",
    reference: env.booked.reference,
    resendId: "re_anna",
    type: "email.bounced",
  });
  // A delivery reported after the bounce doesn't hide it.
  await post(env, {
    body: event({ at: "2027-01-12T09:31:00.000Z", emailId: "re_anna", type: "email.delivered" }),
  });
  expect(await confirmationStatus(env)).toMatchObject({ status: "bounced" });
});

test("unsigned, wrongly signed and stale requests are refused and change nothing", async () => {
  await using env = await setup(SECRET);
  const body = event({ at: "2027-01-12T09:30:05.000Z", emailId: "re_anna", type: "email.bounced" });

  const unsigned = await env.t.fetch(RESEND_WEBHOOK_PATH, { body, method: "POST" });
  const otherSecret = await post(env, { body, secret: `whsec_${btoa("someone else's")}` });
  const stale = await post(env, { body, secondsAgo: 6 * 60 });

  expect([unsigned.status, otherSecret.status, stale.status]).toEqual([401, 401, 401]);
  expect(env.logs.warn.mock.calls).toEqual([
    ["email.webhook_refused", { problem: "HEADERS_MISSING", refusals: 1 }],
    ["email.webhook_refused", { problem: "SIGNATURE_MISMATCH", refusals: 1 }],
    ["email.webhook_refused", { problem: "TIMESTAMP_OUT_OF_RANGE", refusals: 1 }],
  ]);
  expect(await confirmationStatus(env)).toMatchObject({ status: "accepted" });
});

test("refusals are logged once a minute per problem, with how many there were", async () => {
  await using env = await setup(SECRET);
  const body = event({ at: "2027-01-12T09:30:05.000Z", emailId: "re_anna", type: "email.bounced" });
  const forged = async () => await post(env, { body, secret: `whsec_${btoa("someone else's")}` });

  for (let i = 0; i < 5; i++) {
    expect((await forged()).status).toBe(401);
  }
  await env.t.fetch(RESEND_WEBHOOK_PATH, { body, method: "POST" });
  vi.advanceTimersByTime(60_000);
  await forged();

  expect(env.logs.warn.mock.calls).toEqual([
    ["email.webhook_refused", { problem: "SIGNATURE_MISMATCH", refusals: 1 }],
    // Another problem is logged at once.
    ["email.webhook_refused", { problem: "HEADERS_MISSING", refusals: 1 }],
    // A minute on: the four held back, and this one.
    ["email.webhook_refused", { problem: "SIGNATURE_MISMATCH", refusals: 5 }],
  ]);
});

test("events this deployment doesn't track are answered 200 and ignored", async () => {
  await using env = await setup(SECRET);

  const opened = await post(env, {
    body: event({ at: "2027-01-12T09:31:00.000Z", emailId: "re_anna", type: "email.opened" }),
  });
  const someoneElses = await post(env, {
    body: event({ at: "2027-01-12T09:31:00.000Z", emailId: "re_other", type: "email.bounced" }),
  });
  const notJson = await post(env, { body: "not json" });

  expect([opened.status, someoneElses.status, notJson.status]).toEqual([200, 200, 400]);
  expect(await confirmationStatus(env)).toMatchObject({ status: "accepted" });
  expect(await env.admin.query(api.bookings.emailProblems, {})).toEqual([]);
});

test("without RESEND_WEBHOOK_SECRET the endpoint says it isn't set up", async () => {
  await using env = await setup(null);
  const body = event({ at: "2027-01-12T09:30:05.000Z", emailId: "re_anna", type: "email.sent" });

  expect((await post(env, { body })).status).toBe(503);
  expect(env.logs.error).toHaveBeenCalledWith("email.webhook_not_configured");
});
