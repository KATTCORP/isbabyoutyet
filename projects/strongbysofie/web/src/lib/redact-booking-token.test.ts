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

test("a booking's token in a URL-encoded link is cut out too", () => {
  expect(
    redactBookingTokens(`/login?redirect=%2Fbooking%2F${TOKEN}%3Fx%3D1 %2fbooking%2f${TOKEN}`),
  ).toBe("/login?redirect=%2Fbooking%2F[token]%3Fx%3D1 %2fbooking%2f[token]");
});

test("a booking's token in a link URL-encoded twice is cut out too", () => {
  expect(redactBookingTokens(`/login?r=%252Fbooking%252F${TOKEN}%253Fx`)).toBe(
    "/login?r=%252Fbooking%252F[token]%253Fx",
  );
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
    // Any bearer token is cut out whole.
    message: "Bearer [token] at /booking/[token]",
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
  expect(redactSecrets("/x?r=%252Fcalendar%252Fadmin%252Fq7Jc0mVb3xZk_9.ics")).toBe(
    "/x?r=%252Fcalendar%252Fadmin%252F[token].ics",
  );
  expect(redactSecrets("/Calendar/Admin/q7Jc0mVb3xZk_9.ics")).toBe("/Calendar/Admin/[token].ics");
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

test.each([
  "+46701740605",
  "070-174 06 05",
  "0701740605",
  "070 174 06 05",
  "+46 (0)70 174 06 05",
  "0046701740605",
  "+447700900123",
])("a phone number written %s is cut out", (phone) => {
  expect(redactSecrets(`{ phone: '${phone}' } tel:${phone} a\\n${phone}.`)).toBe(
    String.raw`{ phone: '[phone]' } tel:[phone] a\n[phone].`,
  );
});

test("a time, a date, an amount and an id are no phone number", () => {
  const text =
    "2027-01-07T07:00:00.000+01:00 1765958400000 2027-07012345678 1650 a0701740605b 0.0701740605";

  expect(redactSecrets(text)).toBe(text);
});
