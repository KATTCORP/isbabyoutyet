import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { EmailMessage } from "./emailSender";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents, signedInUser } from "./test.setup";

/** A local backend, whose "sending" is a log line, captured. */
function setup() {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ log, t }, () => {
    log.mockRestore();
  });
}

function emailsSent(log: ReturnType<typeof setup>["log"]): Array<EmailMessage> {
  return log.mock.calls.flatMap(([message, details]) =>
    message === "email.fake_delivery" ? [details] : [],
  );
}

test("an admin's test goes to her own address, the email she is looking at with its made-up data", async () => {
  await using env = setup();
  const admin = await signedInUser(env.t, { email: "sofie@example.com", isAdmin: true });

  expect(
    await admin.action(api.emailPreview.sendTest, {
      email: "booking-confirmation",
      locale: "en",
      variant: "single-payment",
      vat: "unregistered",
    }),
  ).toEqual({ to: "sofie@example.com" });

  const [sent, ...more] = emailsSent(env.log);
  expect(more).toEqual([]);
  expect(sent?.to).toBe("sofie@example.com");
  expect(sent?.subject).toBe("You're booked: Between-the-holidays class 🥊");
  expect(sent?.text).toMatch(/Tuesday,? 29 December 2026 18:00–19:15/);
  expect(sent?.text).toContain("Pay SEK 150 to bankgiro 000-0000 or Swish 070-174 06 99");
  // From the seller without VAT it was looking at.
  expect(sent?.text).toContain("No VAT added");
  // Nobody it describes gets anything.
  expect(JSON.stringify(emailsSent(env.log))).not.toContain('anna.andersson@example.com"');
});

test("only admins can send a test", async () => {
  await using env = setup();
  const visitor = await signedInUser(env.t, { email: "visitor@example.com", isAdmin: false });
  const args: FunctionArgs<typeof api.emailPreview.sendTest> = {
    email: "password-reset",
    locale: "sv",
    variant: "default",
    vat: "registered",
  };

  await expect(env.t.action(api.emailPreview.sendTest, args)).rejects.toThrow("Not authenticated");
  await expect(visitor.action(api.emailPreview.sendTest, args)).rejects.toThrow("Not authorized");
  expect(emailsSent(env.log)).toEqual([]);
});
