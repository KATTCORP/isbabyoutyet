import { advanceTime } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api, components } from "./_generated/api";
import { RESEND_WEBHOOK_PATH } from "./resendWebhook";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  bookedOf,
  keepAppIdsApart,
  modules,
  registerComponents,
  resendComponentEmailId,
  signedInUser,
} from "./test.setup";

/** A made-up signing secret, in Resend's shape (`whsec_` and base64). */
const SECRET = `whsec_${btoa("a test secret, not Resend's")}`;

/** `v1,<base64>`: the HMAC-SHA256 of `content` under the `whsec_` secret's key, as Resend (Svix) signs. */
async function webhookSignature(opts: { content: string; secret: string }) {
  const keyBytes = Uint8Array.from(atob(opts.secret.slice("whsec_".length)), (char) =>
    char.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(opts.content));
  return `v1,${btoa(String.fromCharCode(...new Uint8Array(mac)))}`;
}

/** A production backend with `secret` as its `RESEND_WEBHOOK_SECRET`, and one booking whose confirmation Resend accepted as `re_anna` (`fetch` stubbed). */
async function setup(secret: string | null) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  if (secret !== null) {
    vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);
  }
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("PERSONAL_DATA_KEY", btoa("p".repeat(32)));
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_url, init) => {
      const body: { to: Array<string> } = JSON.parse(String(init?.body));
      return Response.json({
        id: body.to[0] === "anna@example.com" ? "re_anna" : `re_${crypto.randomUUID()}`,
      });
    }),
  );
  const logs = {
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
    log: vi.spyOn(console, "log").mockImplementation(() => {}),
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
  } satisfies Record<string, ReturnType<typeof vi.spyOn>>;
  const t = convexTest(schema, modules);
  registerComponents(t);
  await keepAppIdsApart(t);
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
  // The confirmation's first attempt, which Resend accepts.
  await advanceTime(t, 1000);
  return makeResource({ admin, booked, courseId, logs, t }, () => {
    for (const spy of Object.values(logs)) {
      spy.mockRestore();
    }
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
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
  // The Resend component recorded it too.
  const emailId = await resendComponentEmailId(env.t, "re_anna");
  expect(await env.t.query(components.resend.lib.getStatus, { emailId })).toMatchObject({
    status: "delivered",
  });
});

test("each problem Resend reports lands on the card, suppressed too (which the component doesn't know)", async () => {
  await using env = await setup(SECRET);
  const statuses: Array<string | undefined> = [];
  for (const [type, extra] of [
    ["email.delivery_delayed", {}],
    ["email.failed", { failed: { reason: "reached_daily_quota" } }],
  ] as const) {
    await post(env, {
      body: event({ at: "2027-01-12T09:30:05.000Z", emailId: "re_anna", extra, type }),
    });
    statuses.push((await confirmationStatus(env))?.status);
  }
  expect(statuses).toEqual(["delivery_delayed", "failed"]);
  expect(await confirmationStatus(env)).toMatchObject({ problem: "reached_daily_quota" });

  await using other = await setup(SECRET);
  const suppressed = await post(other, {
    body: event({ at: "2027-01-12T09:30:05.000Z", emailId: "re_anna", type: "email.suppressed" }),
  });
  expect(suppressed.status).toBe(200);
  expect(await confirmationStatus(other)).toMatchObject({ status: "suppressed" });
  expect(await other.admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({ status: "suppressed" }),
  ]);

  await using third = await setup(SECRET);
  await post(third, {
    body: event({ at: "2027-01-12T09:30:05.000Z", emailId: "re_anna", type: "email.complained" }),
  });
  expect(await confirmationStatus(third)).toMatchObject({ status: "complained" });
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
    ["email.webhook_refused", { problem: "Missing required headers" }],
    ["email.webhook_refused", { problem: "No matching signature found" }],
    ["email.webhook_refused", { problem: "Message timestamp too old" }],
  ]);
  expect(await confirmationStatus(env)).toMatchObject({ status: "accepted" });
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

test("an event that may be about an email whose attempt isn't recorded yet is answered 503, for Resend to send again", async () => {
  await using env = await setup(SECRET);
  // A receipt being sent: its attempt has asked Resend, but not recorded the answer yet.
  await env.t.run(async (ctx) => {
    const booking = await ctx.db.query("bookings").first();
    if (!booking) {
      throw new Error("expected the booking");
    }
    await ctx.db.insert("bookingEmails", {
      bookingId: booking._id,
      kind: "receipt",
      state: { at: Date.now(), attempts: 0, kind: "sending", staleAt: Date.now() + 60_000 },
      to: "anna@example.com",
    });
  });
  const early = await post(env, {
    body: event({ at: "2027-01-12T09:31:00.000Z", emailId: "re_not_yet", type: "email.sent" }),
  });
  expect(early.status).toBe(503);
  expect(env.logs.warn).toHaveBeenCalledWith("email.webhook_retry_later", {
    resendId: "re_not_yet",
    type: "email.sent",
  });
});
