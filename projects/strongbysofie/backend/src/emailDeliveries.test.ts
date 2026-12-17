import { expect, test } from "vitest";
import {
  CONFIG_RETRY_DELAYS_MS,
  EMAIL_DELIVERY_STATUSES,
  EMAIL_MAX_ATTEMPTS,
  RETRY_DELAYS_MS,
  afterFailure,
  isEmailProblem,
  isPendingDelivery,
  supersedes,
  webhookBody,
} from "./emailDeliveries";
import type { DeliveryState } from "./emailDeliveries";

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

test("a status only gives way to newer news", () => {
  const at = (status: DeliveryState["status"], statusAt: number): DeliveryState => ({
    status,
    statusAt,
  });
  expect(supersedes(at("delivered", 1), at("accepted", 2))).toBe(true);
  expect(supersedes(at("sent", 3), at("delivered", 2))).toBe(false);
  expect(supersedes(at("bounced", 3), at("delivered", 2))).toBe(true);
  expect(supersedes(at("delivered", 4), at("bounced", 3))).toBe(false);
  expect(supersedes(at("delivery_delayed", 5), at("delivery_delayed", 4))).toBe(true);
  expect(supersedes(at("delivery_delayed", 4), at("delivery_delayed", 4))).toBe(false);
});

test("bounces, complaints, failures, suppressions and refusals are problems", () => {
  expect(isEmailProblem("bounced")).toBe(true);
  expect(isEmailProblem("rejected")).toBe(true);
  expect(isEmailProblem("delivered")).toBe(false);
  expect(isEmailProblem("delivery_delayed")).toBe(false);
});

test("a failure that may pass is retried on its schedule, about a day in all, then given up", () => {
  const schedule = RETRY_DELAYS_MS.map((_, index) =>
    afterFailure({ attempts: index + 1, kind: "transient" }),
  );
  expect(schedule.map((next) => (next.status === "retrying" ? next.retryInMs : null))).toEqual([
    ...RETRY_DELAYS_MS,
  ]);
  expect(afterFailure({ attempts: EMAIL_MAX_ATTEMPTS, kind: "transient" })).toEqual({
    status: "gave_up",
  });
  const day = 24 * 60 * 60_000;
  for (const delays of [RETRY_DELAYS_MS, CONFIG_RETRY_DELAYS_MS]) {
    const total = delays.reduce((sum, delay) => sum + delay, 0);
    expect(total).toBeGreaterThan(day * 0.9);
    expect(total).toBeLessThanOrEqual(day);
    expect(delays).toHaveLength(EMAIL_MAX_ATTEMPTS - 1);
  }
});

test("our setup is retried slowly; an address or a bug of ours not at all", () => {
  expect(afterFailure({ attempts: 1, kind: "config" })).toEqual({
    retryInMs: CONFIG_RETRY_DELAYS_MS[0],
    status: "retrying",
  });
  expect(afterFailure({ attempts: EMAIL_MAX_ATTEMPTS, kind: "config" })).toEqual({
    status: "gave_up",
  });
  expect(afterFailure({ attempts: 1, kind: "recipient" })).toEqual({ status: "rejected" });
  expect(afterFailure({ attempts: 1, kind: "payload" })).toEqual({ status: "rejected" });
});

test("only an email still being tried is pending, and giving up is a problem", () => {
  expect(EMAIL_DELIVERY_STATUSES.filter((status) => isPendingDelivery(status))).toEqual([
    "sending",
    "retrying",
  ]);
  expect(isEmailProblem("gave_up")).toBe(true);
  expect(isEmailProblem("retrying")).toBe(false);
});
