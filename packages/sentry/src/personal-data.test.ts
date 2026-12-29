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
  ["URL-encoded twice", "?e=anna%2540x.se&x=1", "?e=[email]&x=1"],
])("an email address %s is cut out", (...[, text, redacted]) => {
  expect(redactPersonalData(text)).toBe(redacted);
});

test.each([
  ["a package version", "npm:@sentry/node react@19.3.1"],
  ["a scoped package", "@workspace/sentry@0.0.0"],
  ["a DSN", "https://abc123@o1.ingest.sentry.io/1"],
  ["a bare @", "ping @anna in #general"],
  ["an image at a pixel density", "logo@2x.png image@3x.webp"],
  ["a host without a top-level domain", "anna@localhost"],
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
  ["with an en dash", "850709\u20139805"],
  ["with a minus sign", "850709\u22129805"],
  ["with a no-break space", "850709\u00A09805"],
  ["in fullwidth digits", "８５０７０９－９８０５"],
  ["YYMMDD NNNN", "900101 1239"],
  ["YYYYMMDD NNNN", "19900101 1239"],
  ["samordningsnummer YYMMDD-NNNN", "850769-9802"],
  ["samordningsnummer YYMMDDNNNN", "9001611236"],
  ["samordningsnummer YYYYMMDDNNNN", "199001611236"],
  ["born in the 1800s", "18900101-9802"],
  ["a leap day", "20000229-1235"],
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
  ["a date and a time with a dash", "261218-1430"],
  ["a timestamped file name", "backup-20261218-1430.json"],
  ["a date and a time, twelve digits", "20261218-1430"],
  ["a + date that fails the check digit", "100101+1000"],
  ["a samordningsnummer with a wrong check digit", "850769-9805"],
  ["a UUID starting with a date", "19850709-9805-4abc-8def-123456789012"],
  ["a UUID", "123e4567-e89b-12d3-a456-426614174000"],
  ["inside a word", "pnr8507099805"],
  ["twelve digits that are no date", "198513099805"],
  ["ten digits, a date but a wrong check digit", "8507099806"],
  ["a mobile number", "0761234567"],
  ["a mobile number with a valid date but a wrong check digit", "0701234567"],
  ["an international number", "+46701234567"],
  ["a month that isn't one", "851309-9805"],
  ["a day that isn't one", "850230-9805"],
  ["29 February outside a leap year", "19010229-9805"],
  ["a samordningsnummer day out of range", "850792-9805"],
  ["29 February outside a leap year, valid check digit", "19010229-9807"],
  ["an order number", "SBS-1042 order 20251217"],
  ["digits inside an id", "k57198507099805xyz"],
  ["thirteen digits", "1985070998051"],
  ["an ISO date", "2025-12-17T08:00:00.000Z"],
])("%s is not a personnummer", (_name, text) => {
  expect(redactPersonalData(text)).toBe(text);
});

test("a one-time key first in a query without its ? is cut out, a code in a sentence is not", () => {
  expect(redactPersonalData("code=abc123&state=x")).toBe("code=[token]&state=x");
  expect(redactPersonalData("code=ENOENT while reading")).toBe("code=ENOENT while reading");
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
  ["a Resend API key", "key re_c1tpEyD8_NKFusih9vKVQknRAQf refused", "key re_[secret] refused"],
  ["a webhook secret", "secret whsec_dGVzdCBzZWNyZXQ= wrong", "secret whsec_[secret] wrong"],
  [
    "a JWT",
    "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl expired",
    "token [jwt] expired",
  ],
  ["a bearer token", "Authorization: Bearer abc.DEF_123-456/7+8=", "Authorization: Bearer [token]"],
  [
    "a lowercase bearer token",
    "authorization: bearer abc.DEF_123",
    "authorization: bearer [token]",
  ],
  [
    "basic credentials",
    "Authorization: Basic dXNlcjpwYXNzd29yZA==",
    "Authorization: Basic [token]",
  ],
  ["a VAPID key", "VAPID_PRIVATE_KEY=Zx9k-abc_DEF", "VAPID_PRIVATE_KEY=[secret]"],
  ["a lowercase name", "vapid_private_key=Zx9k", "vapid_private_key=[secret]"],
  [
    "a Better Auth secret with spaces",
    "{ BETTER_AUTH_SECRET: 'hunter2 hunter2' }",
    "{ BETTER_AUTH_SECRET: '[secret]' }",
  ],
  ["a name in JSON", '{"BETTER_AUTH_SECRET":"abc"}', '{"BETTER_AUTH_SECRET":"[secret]"}'],
  [
    "a camelCase name",
    "{ apiKey: 'abc', accessToken: 'def' }",
    "{ apiKey: '[secret]', accessToken: '[secret]' }",
  ],
  [
    "a name that is the word itself",
    'TOKEN=a SECRET: b PASSWORD = "p a s s"',
    'TOKEN=[secret] SECRET: [secret] PASSWORD = "[secret]"',
  ],
  ["one after another name", "env: API_KEY=abc", "env: API_KEY=[secret]"],
  [
    "an access token in a link",
    "/cb?access_token=abc&state=x#id_token=def",
    "/cb?access_token=[token]&state=x#id_token=[token]",
  ],
  ["a token in a link URL-encoded twice", "%253Ftoken%253Dabc", "%253Ftoken%253D[token]"],
  ["a reset token with . ~ and %", "/reset-password/ab.c~d%2Be?x=1", "/reset-password/[token]?x=1"],
  ["an object value", "apiKey: { value: 'abc' }, x: 1", "apiKey: [secret], x: 1"],
  ["an array value", "TOKEN=[abc, def]", "TOKEN=[secret]"],
  [
    "a PEM key across lines",
    "privateKey: '-----BEGIN KEY-----\nMIIE\n-----END KEY-----' ok",
    "privateKey: '[secret]' ok",
  ],
  ["escaped JSON", String.raw`{\"password\":\"abc\"}`, String.raw`{\"password\":\"[secret]\"}`],
  [
    "a hyphenated header",
    "x-api-key: abc123 API-KEY: def",
    "x-api-key: [secret] API-KEY: [secret]",
  ],
  ["apikey in one word", "apikey: abc APIKEY=def", "apikey: [secret] APIKEY=[secret]"],
  ["an Authorization Token", "Authorization: Token abc123def", "Authorization: Token [token]"],
])("%s is cut out", (...[, text, redacted]) => {
  expect(redactPersonalData(text)).toBe(redacted);
});

test.each([
  ["a Resend email id", "re_anna resend id 4ef9a417-02e9-4d39-ad75-9611e0fcc33c"],
  ["an identifier starting with re_", "re_render_component_tree re_renderingWithLongName123"],
  ["the word bearer", "the bearer of the card"],
  ["a variable that isn't set", "RESEND_WEBHOOK_SECRET is not set"],
  ["a count of tokens", "MAX_TOKENS: 1000 TOKEN_COUNT=5 tokenHash: 'abc' token: 1000"],
  [
    "flags named after a secret",
    "hasPassword: true, isSecret: false, noToken: null, secret: undefined",
  ],
  ["placeholders and empty values", "secret: [Object] password: [secret] TOKEN='' tokens: []"],
  [
    "basic in prose",
    "Using basic authentication. Basic plan: 1200 kr. Basic information available",
  ],
  ["a CSS variable", "color: var(--token-color); --token-color: red"],
])("%s is left alone", (_name, text) => {
  expect(redactPersonalData(text)).toBe(text);
});

// The worst input for each pattern, 100 KB of it: each must stay linear in the text.
test.each([
  ["JWT", "eyJ-".repeat(25_000)],
  ["JWT, dotted", "eyJaaaa.eyJaaaa-".repeat(6250)],
  ["a secret's name", "TOKEN".repeat(20_000)],
  ["a secret's name in words", `A${"_SECRET".repeat(14_000)}`],
  ["names and separators", "a: ".repeat(33_000)],
  ["an unterminated quoted value", `SECRET: "${"a".repeat(100_000)}`],
  ["email, dotted domain", `x@${"a.".repeat(50_000)}1`],
  ["email, encoded @", `a${"%40a".repeat(25_000)}`],
  ["email, many @", "a@a".repeat(33_000)],
  ["email, long local part", `${"a".repeat(100_000)}@b`],
  ["digits", "1".repeat(100_000)],
  ["digits and dashes", "123456-".repeat(14_000)],
  [String.raw`literal \n`, String.raw`\n1`.repeat(33_000)],
  ["Bearer", "Bearer ".repeat(14_000)],
  ["re_", "re_-".repeat(25_000)],
  ["push hosts", `https://${"a.".repeat(50_000)}`],
  ["links", "https://a.".repeat(10_000)],
  ["queries", "?token=".repeat(14_000)],
  ["reset paths", "/reset-password/%2".repeat(5500)],
  ["unclosed quoted values", 'TOKEN:"a'.repeat(12_500)],
  ["mixed quotes", "TOKEN:'a\"TOKEN:\"b'".repeat(5000)],
  ["unclosed braces", "TOKEN:{".repeat(14_000)],
  ["escaped quotes", String.raw`\"token\":\"a`.repeat(7000)],
  ["short names", "n:".repeat(50_000)],
  ["Basic", "Basic a".repeat(14_000)],
])("%s takes linear time", (_name, text) => {
  const started = performance.now();
  redactPersonalData(text);
  // Quadratic took seconds on these; linear takes a few milliseconds (with room for a busy CI).
  expect(performance.now() - started).toBeLessThan(250);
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
