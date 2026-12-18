import { expect, test } from "vitest";
import { TEST_ADDRESSES, testAddress, testAddressCase } from "./testAddresses";

test.each([
  ["anna@example.com", "delivered"],
  ["delivered@resend.dev", "delivered"],
  ["bounced@resend.dev", "bounced"],
  ["Bounced+k3f9@Resend.dev", "bounced"],
  ["complained+x1y2@resend.dev", "complained"],
  ["suppressed@resend.dev", "suppressed"],
  ["suppressed+k3f9@resend.dev", "suppressed"],
  ["delivered+delay+k3f9@resend.dev", "delayed"],
  ["anna+delay@example.com", "delayed"],
  ["anna+flaky@example.com", "flaky"],
  ["delivered+reject@resend.dev", "rejected"],
  ["delivered+silent+abcd@resend.dev", "silent"],
  // A label wins over a base.
  ["bounced+silent@resend.dev", "silent"],
  // A base counts only on Resend's test domain, and only before the first `+`.
  ["bounced@example.com", "delivered"],
  ["anna+bounced@resend.dev", "delivered"],
  // With several labels the list's order decides, not where they stand.
  ["anna+reject+delay@example.com", "delayed"],
  ["anna+delay+reject@example.com", "delayed"],
  // A label is a whole label, not part of one.
  ["anna+delayed@example.com", "delivered"],
  ["not an address", "delivered"],
])("%s is %s", (address, name) => {
  expect(testAddressCase(address).name).toBe(name);
});

test("every case's address, with a unique label, is recognised as that case", () => {
  for (const testCase of TEST_ADDRESSES) {
    const address = testAddress(testCase, "k3f9");
    expect(address).toMatch(/^[a-z]+(\+[a-z0-9]+)+@resend\.dev$/u);
    expect(testAddressCase(address)).toBe(testCase);
  }
  expect(TEST_ADDRESSES.map((testCase) => testAddress(testCase, "k3f9"))).toEqual([
    "delivered+k3f9@resend.dev",
    "delivered+delay+k3f9@resend.dev",
    "bounced+k3f9@resend.dev",
    "complained+k3f9@resend.dev",
    "suppressed+k3f9@resend.dev",
    "delivered+flaky+k3f9@resend.dev",
    "delivered+reject+k3f9@resend.dev",
    "delivered+silent+k3f9@resend.dev",
  ]);
});
