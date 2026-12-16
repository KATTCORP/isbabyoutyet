import { expect, test } from "vitest";

import { redactBookingTokens } from "@/lib/redact-booking-token";

/** The parts of a Sentry event that carry URLs. */
type SentEvent = {
  breadcrumbs: Array<{ data: { from: string; to: string } }>;
  request: { url: string };
  transaction: string;
};

const TOKEN = "q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv";

test("a booking's token is cut out of every URL in an event, and the event stays valid JSON", () => {
  const event: SentEvent = {
    breadcrumbs: [{ data: { from: "/book/mammatraning-var-2027", to: `/booking/${TOKEN}` } }],
    request: { url: `https://strongbysofie.se/booking/${TOKEN}?x=1#top` },
    transaction: "/booking/$token",
  };

  const redacted = redactBookingTokens(JSON.stringify(event));

  expect(redacted).not.toContain(TOKEN);
  expect(JSON.parse(redacted)).toEqual({
    breadcrumbs: [{ data: { from: "/book/mammatraning-var-2027", to: "/booking/[token]" } }],
    request: { url: "https://strongbysofie.se/booking/[token]?x=1#top" },
    // The route's own name has no token in it.
    transaction: "/booking/$token",
  } satisfies SentEvent);
});

test("other addresses are left alone", () => {
  const text = "/book/mammatraning-var-2027 /admin/bookings?status=booked";

  expect(redactBookingTokens(text)).toBe(text);
});
