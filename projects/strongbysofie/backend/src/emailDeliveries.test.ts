import { expect, test } from "vitest";
import { emailEventFromWebhook, isEmailProblem, supersedes } from "./emailDeliveries";

test("a webhook body gives the email's id, status, time and Resend's reason, and nothing else", () => {
  expect(
    emailEventFromWebhook({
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
  ).toEqual({
    problem: "Permanent/Suppressed: The recipient's email address is on the suppression list.",
    resendId: "56761188-7520-42d8-8898-ff6fc54ce618",
    status: "bounced",
    statusAt: Date.parse("2026-11-22T23:41:12.126Z"),
    type: "email.bounced",
  });
  expect(
    emailEventFromWebhook({
      created_at: "not a date",
      data: { email_id: "re_1", failed: { reason: "reached_daily_quota" } },
      type: "email.failed",
    }),
  ).toMatchObject({ problem: "reached_daily_quota", statusAt: 0 });
  expect(
    emailEventFromWebhook({ created_at: "", data: { email_id: "re_1" }, type: "email.sent" }),
  ).toMatchObject({ problem: null, status: "sent" });
});

test("events it doesn't track, and bodies that aren't events, give nothing", () => {
  for (const body of [
    null,
    "email.sent",
    [],
    { data: { email_id: "re_1" }, type: "email.opened" },
    { data: { email_id: "re_1" }, type: "contact.created" },
    { data: {}, type: "email.sent" },
    { type: "email.sent" },
  ]) {
    expect(emailEventFromWebhook(body)).toBeNull();
  }
});

test("a status only gives way to newer news", () => {
  const at = (status: Parameters<typeof supersedes>[0]["status"], statusAt: number) => ({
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
