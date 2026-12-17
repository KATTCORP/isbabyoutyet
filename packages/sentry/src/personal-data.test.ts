import { expect, test } from "vitest";
import { redactPersonalData } from "./personal-data.js";

test("email addresses are cut out, a Sentry DSN's key is not", () => {
  expect(
    redactPersonalData(
      "Resend refused anna.svensson+test@example.co.uk and Bob@Mail.se; dsn https://abc123@o1.ingest.sentry.io/1",
    ),
  ).toBe("Resend refused [email] and [email]; dsn https://abc123@o1.ingest.sentry.io/1");
});

test.each([
  ["international", "åsa@x.se and anna@bröd.se", "[email] and [email]"],
  ["URL-encoded", "/login?email=anna%40x.se&next=%2F", "/login?email=[email]&next=%2F"],
  ["URL-encoded, mixed case", "to=Anna.S%40Example.SE", "to=[email]"],
  [String.raw`after a literal \n`, String.raw`'line1\nanna@x.se'`, String.raw`'line1\n[email]'`],
  ["after a real newline", "line1\nanna@x.se", "line1\n[email]"],
  [String.raw`after a literal \t`, String.raw`a:\tanna@x.se`, String.raw`a:\t[email]`],
  ["in object-inspect text", "{ email: 'anna@x.se' }", "{ email: '[email]' }"],
])("an email address %s is cut out", (...[, text, redacted]) => {
  expect(redactPersonalData(text)).toBe(redacted);
});

test.each([
  ["a package version", "npm:@sentry/node react@19.3.1"],
  ["a scoped package", "@workspace/sentry@0.0.0"],
  ["a DSN", "https://abc123@o1.ingest.sentry.io/1"],
  ["a bare @", "ping @anna in #general"],
])("%s is not an email address", (_name, text) => {
  expect(redactPersonalData(text)).toBe(text);
});

// Skatteverket's published test numbers, and others with a valid check digit; nobody's.
test.each([
  ["YYMMDD-NNNN", "850709-9805"],
  ["YYYYMMDD-NNNN", "19850709-9805"],
  ["YYYYMMDDNNNN", "198507099805"],
  ["YYMMDDNNNN, valid check digit", "8507099805"],
  ["YYMMDD+NNNN (100 or older)", "121212+1212"],
  ["YYMMDD NNNN", "900101 1239"],
  ["YYYYMMDD NNNN", "19900101 1239"],
  ["samordningsnummer YYMMDD-NNNN", "850769-9805"],
  ["samordningsnummer YYMMDDNNNN", "9001611236"],
  ["samordningsnummer YYYYMMDDNNNN", "199001611236"],
  ["born in the 1800s", "18900101-9802"],
  ["a leap day", "20000229-1234"],
])("a personnummer written %s is cut out wherever it stands", (_name, pnr) => {
  const written = [
    pnr,
    `pnr:${pnr}`,
    `pnr: '${pnr}'`,
    `{"pnr":"${pnr}"}`,
    `(${pnr})`,
    String.raw`line1\n${pnr}`,
    String.raw`a\t${pnr}`,
    `line1\n${pnr}`,
    `pnr_${pnr}.`,
  ];

  expect(written.map(redactPersonalData)).toEqual(
    written.map((text) => text.replace(pnr, "[personnummer]")),
  );
});

test.each([
  ["a Unix time in seconds", "1765958400"],
  ["a Unix time in milliseconds", "1765958400000"],
  ["a date and a time", "251217 1430"],
  ["twelve digits that are no date", "198513099805"],
  ["ten digits, a date but a wrong check digit", "8507099806"],
  ["a mobile number", "0761234567"],
  ["a mobile number with a valid date but a wrong check digit", "0701234567"],
  ["an international number", "+46701234567"],
  ["a month that isn't one", "851309-9805"],
  ["a day that isn't one", "850230-9805"],
  ["29 February outside a leap year", "19010229-9805"],
  ["a samordningsnummer day out of range", "850792-9805"],
  ["an order number", "SBS-1042 order 20251217"],
  ["digits inside an id", "k57198507099805xyz"],
  ["thirteen digits", "1985070998051"],
  ["an ISO date", "2025-12-17T08:00:00.000Z"],
])("%s is not a personnummer", (_name, text) => {
  expect(redactPersonalData(text)).toBe(text);
});

test("one-time keys in password-reset and verification links are cut out, URL-encoded too", () => {
  expect(
    redactPersonalData(
      "https://x.se/auth/reset-password?token=abc.DEF-123&lang=sv https://x.se/api/auth/reset-password/Zx9_k?callbackURL=%2F /verify?code=999",
    ),
  ).toBe(
    "https://x.se/auth/reset-password?token=[token]&lang=sv https://x.se/api/auth/reset-password/[token]?callbackURL=%2F /verify?code=[token]",
  );
  expect(
    redactPersonalData(
      "/login?redirect=%2Fauth%2Freset-password%2FZx9_k /sign-in?next=%2Fverify%3Ftoken%3Dabc123",
    ),
  ).toBe(
    "/login?redirect=%2Fauth%2Freset-password%2F[token] /sign-in?next=%2Fverify%3Ftoken%3D[token]",
  );
});

test.each([
  ["a Resend API key", "key re_123abc_DEFghiJKLmnoPQR456 refused", "key re_[secret] refused"],
  ["a webhook secret", "secret whsec_dGVzdCBzZWNyZXQ= wrong", "secret whsec_[secret] wrong"],
  [
    "a JWT",
    "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl expired",
    "token [jwt] expired",
  ],
  ["a bearer token", "Authorization: Bearer abc.DEF_123-456/7+8=", "Authorization: Bearer [token]"],
  ["a VAPID key", "VAPID_PRIVATE_KEY=Zx9k-abc_DEF", "VAPID_PRIVATE_KEY=[secret]"],
  [
    "a Better Auth secret",
    "{ BETTER_AUTH_SECRET: 'hunter2hunter2' }",
    "{ BETTER_AUTH_SECRET: '[secret]' }",
  ],
])("%s is cut out", (...[, text, redacted]) => {
  expect(redactPersonalData(text)).toBe(redacted);
});

test.each([
  ["a Resend email id", "re_anna resend id 4ef9a417-02e9-4d39-ad75-9611e0fcc33c"],
  ["an identifier starting with re_", "re_render_component_tree"],
  ["the word bearer", "the bearer of the card"],
  ["a variable that isn't set", "RESEND_WEBHOOK_SECRET is not set"],
])("%s is left alone", (_name, text) => {
  expect(redactPersonalData(text)).toBe(text);
});

test("a Web Push subscription's endpoint keeps only its push service", () => {
  expect(
    [
      "https://fcm.googleapis.com/fcm/send/dXk3:APA91bH-x_y",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAAABk",
      "https://web.push.apple.com/QGuQyavXutnMmGh",
      "https://wns2-db5p.notify.windows.com/w/?token=BQYAAA%2b",
      "Failed to send notification: WebPushError endpoint https://web.push.apple.com/QGuQ 410",
    ].map(redactPersonalData),
  ).toEqual([
    "https://fcm.googleapis.com/[endpoint]",
    "https://updates.push.services.mozilla.com/[endpoint]",
    "https://web.push.apple.com/[endpoint]",
    "https://wns2-db5p.notify.windows.com/[endpoint]",
    "Failed to send notification: WebPushError endpoint https://web.push.apple.com/[endpoint] 410",
  ]);
});
