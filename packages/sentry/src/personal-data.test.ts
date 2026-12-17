import { expect, test } from "vitest";
import { redactPersonalData } from "./personal-data.js";

test("email addresses are cut out, a Sentry DSN's key is not", () => {
  expect(
    redactPersonalData(
      "Resend refused anna.svensson+test@example.co.uk and Bob@Mail.se; dsn https://abc123@o1.ingest.sentry.io/1",
    ),
  ).toBe("Resend refused [email] and [email]; dsn https://abc123@o1.ingest.sentry.io/1");
});

test("package versions are not email addresses", () => {
  const text = "npm:@sentry/node react@19.3.1";

  expect(redactPersonalData(text)).toBe(text);
});

test("Swedish personal identity numbers are cut out in every written form", () => {
  expect(
    redactPersonalData(
      "a 850709-9805 b 19850709-9805 c 198507099805 d 121212+1212 e 850769-9805 (samordningsnummer)",
    ),
  ).toBe(
    "a [personnummer] b [personnummer] c [personnummer] d [personnummer] e [personnummer] (samordningsnummer)",
  );
});

test("numbers that only look like one are left alone, and JSON stays valid", () => {
  // Month 13, a ten-digit Unix time, twelve bare digits in JSON, an id with digits in it.
  const json = JSON.stringify({
    count: 198_507_099_805,
    id: "k57198507099805xyz",
    list: [201_001_011_234],
    month: "851309-9805",
    seconds: 1_765_958_400,
  });

  expect(redactPersonalData(json)).toBe(json);
  expect(JSON.parse(redactPersonalData(json))).toEqual(JSON.parse(json));
});

test("one-time keys in password-reset and verification links are cut out", () => {
  expect(
    redactPersonalData(
      "https://x.se/auth/reset-password?token=abc.DEF-123&lang=sv https://x.se/api/auth/reset-password/Zx9_k?callbackURL=%2F /verify?code=999",
    ),
  ).toBe(
    "https://x.se/auth/reset-password?token=[token]&lang=sv https://x.se/api/auth/reset-password/[token]?callbackURL=%2F /verify?code=[token]",
  );
});

test("inside JSON text the result is still valid JSON", () => {
  const json = JSON.stringify({ message: 'failed for "a@b.se" at /x?token=q"w' });

  expect(JSON.parse(redactPersonalData(json))).toEqual({
    message: 'failed for "[email]" at /x?token=[token]"w',
  });
});

test("a Web Push subscription's endpoint keeps only its push service", () => {
  const json = JSON.stringify({
    endpoints: [
      "https://fcm.googleapis.com/fcm/send/dXk3:APA91bH-x_y",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAAABk",
      "https://web.push.apple.com/QGuQyavXutnMmGh",
      "https://wns2-db5p.notify.windows.com/w/?token=BQYAAA%2b",
    ],
    message:
      "Failed to send notification: WebPushError endpoint https://web.push.apple.com/QGuQ 410",
  });

  expect(JSON.parse(redactPersonalData(json))).toEqual({
    endpoints: [
      "https://fcm.googleapis.com/[endpoint]",
      "https://updates.push.services.mozilla.com/[endpoint]",
      "https://web.push.apple.com/[endpoint]",
      "https://wns2-db5p.notify.windows.com/[endpoint]",
    ],
    message:
      "Failed to send notification: WebPushError endpoint https://web.push.apple.com/[endpoint] 410",
  });
});
