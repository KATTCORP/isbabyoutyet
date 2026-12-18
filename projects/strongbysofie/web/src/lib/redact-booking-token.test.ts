import { expect, test } from "vitest";

import { redactBookingTokens, redactSecrets } from "@/lib/redact-booking-token";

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

test("an API key is cut out of an event, alongside a booking's token", () => {
  const apiKey = "sbs_mcp_q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv";
  const sent = redactSecrets(
    JSON.stringify({ headers: { a: apiKey }, message: `Bearer ${apiKey} at /booking/${TOKEN}` }),
  );

  expect(sent).not.toContain(apiKey.slice(8));
  expect(sent).not.toContain(TOKEN);
  expect(JSON.parse(sent)).toEqual({
    headers: { a: "sbs_mcp_[token]" },
    message: "Bearer sbs_mcp_[token] at /booking/[token]",
  });
});

test("the admin calendar's token is cut out of its address", () => {
  const sent = redactSecrets(
    `GET https://strongbysofie.se/calendar/admin/q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv.ics?lang=en`,
  );

  expect(sent).toBe("GET https://strongbysofie.se/calendar/admin/[token].ics?lang=en");
  expect(
    redactSecrets(
      "/auth/login?redirect=%2Fcalendar%2Fadmin%2Fq7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv.ics",
    ),
  ).toBe("/auth/login?redirect=%2Fcalendar%2Fadmin%2F[token].ics");
  expect(redactSecrets("/calendar/mammatraning-var-2027.ics")).toBe(
    "/calendar/mammatraning-var-2027.ics",
  );
});

test("personal data is cut out too: email addresses, personnummer, reset links", () => {
  const sent = redactSecrets(
    JSON.stringify({
      message:
        "booking.confirmation_undeliverable { reason: 'anna@example.se bounced', pnr: '19850709-9805' } /auth/reset-password?token=abc",
    }),
  );

  expect(JSON.parse(sent)).toEqual({
    message:
      "booking.confirmation_undeliverable { reason: '[email] bounced', pnr: '[personnummer]' } /auth/reset-password?token=[token]",
  });
});
