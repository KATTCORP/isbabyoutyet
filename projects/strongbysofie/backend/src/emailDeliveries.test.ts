import { expect, test } from "vitest";
import {
  BACKOFF,
  EMAIL_MAX_ATTEMPTS,
  backoffCeilingMs,
  hasTriesLeft,
  isEmailProblem,
  retryDelayMs,
  webhookBody,
} from "./emailDeliveries";

test("a webhook body gives the email's id, status, time and Resend's reason, and nothing else", () => {
  expect(
    webhookBody(
      JSON.stringify({
        created_at: "2026-11-22T23:41:12.126Z",
        data: {
          bounce: {
            message: "The recipient's email address is on the suppression list.",
            subType: "Suppressed",
            type: "Permanent",
          },
          email_id: "56761188-7520-42d8-8898-ff6fc54ce618",
          subject: "Din bokning",
          to: ["anna@example.com"],
        },
        type: "email.bounced",
      }),
    ),
  ).toEqual({
    event: {
      problem: "Permanent/Suppressed: The recipient's email address is on the suppression list.",
      resendId: "56761188-7520-42d8-8898-ff6fc54ce618",
      status: "bounced",
      statusAt: Date.parse("2026-11-22T23:41:12.126Z"),
      type: "email.bounced",
    },
    kind: "event",
  });
  expect(
    webhookBody(
      JSON.stringify({
        created_at: "not a date",
        data: { email_id: "re_1", failed: { reason: "reached_daily_quota" } },
        type: "email.failed",
      }),
    ),
  ).toMatchObject({ event: { problem: "reached_daily_quota", statusAt: 0 } });
  expect(
    webhookBody(JSON.stringify({ data: { email_id: "re_1" }, type: "email.delivered" })),
  ).toMatchObject({
    event: { statusAt: 0 },
  });
  expect(
    webhookBody(JSON.stringify({ created_at: "", data: { email_id: "re_1" }, type: "email.sent" })),
  ).toMatchObject({ event: { problem: null, status: "sent" } });
});

test("events it doesn't track, and bodies that aren't events, give nothing", () => {
  for (const body of [
    "null",
    '"email.sent"',
    "[]",
    '{"data":{"email_id":"re_1"},"type":"email.opened"}',
    '{"data":{"email_id":"re_1"},"type":"contact.created"}',
    '{"data":{},"type":"email.sent"}',
    '{"type":"email.sent"}',
  ]) {
    expect(webhookBody(body)).toEqual({ kind: "ignored" });
  }
  expect(webhookBody("not json")).toEqual({ kind: "not_json" });
});

test("bounces, complaints, failures, suppressions and refusals are problems", () => {
  expect(isEmailProblem("bounced")).toBe(true);
  expect(isEmailProblem("rejected")).toBe(true);
  expect(isEmailProblem("delivered")).toBe(false);
  expect(isEmailProblem("delivery_delayed")).toBe(false);
});

test("the backoff's ceiling doubles from its base up to its cap, and never comes down", () => {
  const ceilings = Array.from({ length: 30 }, (_, index) => backoffCeilingMs(index + 1));
  expect(ceilings[0]).toBe(BACKOFF.baseMs);
  expect(ceilings[1]).toBe(BACKOFF.baseMs * 2);
  expect(Math.max(...ceilings)).toBe(BACKOFF.capMs);
  expect(
    ceilings.every((ceiling, index) => index === 0 || ceiling >= (ceilings[index - 1] ?? 0)),
  ).toBe(true);
});

test("a wait is jittered between 0 and its ceiling", () => {
  for (let attempts = 1; attempts < EMAIL_MAX_ATTEMPTS; attempts += 1) {
    const ceiling = backoffCeilingMs(attempts);
    const wait = (random: number) => retryDelayMs({ attempts, random, retryAfterMs: null });
    expect(wait(0)).toBe(0);
    expect(wait(0.5)).toBe(Math.floor(ceiling / 2));
    expect(wait(0.999999)).toBeLessThan(ceiling);
    expect(wait(0.999999)).toBeGreaterThan(ceiling * 0.99);
  }
});

test("Resend's Retry-After is waited at least, up to the attempt's ceiling", () => {
  const at = (retryAfterMs: number | null) =>
    retryDelayMs({ attempts: 3, random: 0.1, retryAfterMs });
  // Ceiling 4 minutes; the jittered wait 24 s.
  expect(at(null)).toBe(24_000);
  expect(at(5000)).toBe(24_000);
  expect(at(60_000)).toBe(60_000);
  // Past the ceiling: the ceiling, so the waits stay inside Resend's idempotency window.
  expect(at(10 * 60_000)).toBe(4 * 60_000);
});

test("even a Retry-After of a day on every attempt keeps an email inside the 24-hour window", () => {
  let worst = 0;
  for (let attempts = 1; attempts < EMAIL_MAX_ATTEMPTS; attempts += 1) {
    worst += retryDelayMs({ attempts, random: 0, retryAfterMs: 24 * 60 * 60_000 });
  }
  expect(worst).toBeLessThan(23 * 60 * 60_000);
});

test("without a Retry-After, an email is tried over most of a day, inside Resend's 24-hour idempotency window", () => {
  const HOUR = 60 * 60_000;
  let worst = 0;
  for (let attempts = 1; attempts < EMAIL_MAX_ATTEMPTS; attempts += 1) {
    worst += retryDelayMs({ attempts, random: 0.999999999, retryAfterMs: null });
  }
  // At worst under 23 hours, and more than 18: most of a day.
  expect(worst).toBeLessThan(23 * HOUR);
  expect(worst).toBeGreaterThan(18 * HOUR);
  // Every wait at its ceiling: 1, 2, 4 … 256 minutes, then 6 h twice: 20½ hours.
  const total = Array.from({ length: EMAIL_MAX_ATTEMPTS - 1 }, (_, index) =>
    backoffCeilingMs(index + 1),
  ).reduce((sum, wait) => sum + wait, 0);
  expect(total).toBe((511 + 2 * 360) * 60_000);
});

test("an email is tried 12 times", () => {
  expect(EMAIL_MAX_ATTEMPTS).toBe(12);
  expect(hasTriesLeft(EMAIL_MAX_ATTEMPTS - 1)).toBe(true);
  expect(hasTriesLeft(EMAIL_MAX_ATTEMPTS)).toBe(false);
});

test("giving up is a problem; retrying isn't yet", () => {
  expect(isEmailProblem("gave_up")).toBe(true);
  expect(isEmailProblem("retrying")).toBe(false);
});
