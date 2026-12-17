import { expect, test } from "vitest";
import { webhookSignature, webhookSignatureProblem } from "./webhookSignature";

// Svix's own example (https://docs.svix.com/receiving/verifying-payloads/how-manual).
const SVIX_EXAMPLE = {
  body: '{"test": 2432232314}',
  id: "msg_p5jXN8AQM9LWM0D4loKWxJek",
  secret: "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw",
  signature: "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
  timestamp: "1614265330",
} satisfies Record<string, string>;
const AT_EXAMPLE = 1_614_265_330_000;

function check(overrides: {
  body?: string;
  now?: number;
  secret?: string;
  signature?: string | null;
}) {
  return webhookSignatureProblem({
    body: overrides.body ?? SVIX_EXAMPLE.body,
    headers: {
      id: SVIX_EXAMPLE.id,
      signature: overrides.signature === undefined ? SVIX_EXAMPLE.signature : overrides.signature,
      timestamp: SVIX_EXAMPLE.timestamp,
    },
    now: overrides.now ?? AT_EXAMPLE,
    secret: overrides.secret ?? SVIX_EXAMPLE.secret,
  });
}

test("Svix's example signature is genuine", async () => {
  expect(
    await webhookSignature({
      content: `${SVIX_EXAMPLE.id}.${SVIX_EXAMPLE.timestamp}.${SVIX_EXAMPLE.body}`,
      secret: SVIX_EXAMPLE.secret,
    }),
  ).toBe(SVIX_EXAMPLE.signature);
  expect(await check({})).toBeNull();
  // While a secret is rotated, the header lists one signature per secret.
  expect(await check({ signature: `v1,bm90IGl0 ${SVIX_EXAMPLE.signature}` })).toBeNull();
});

test("a changed body, another secret or no signature is refused", async () => {
  expect(await check({ body: '{"test": 1}' })).toBe("SIGNATURE_MISMATCH");
  expect(await check({ secret: `whsec_${btoa("another")}` })).toBe("SIGNATURE_MISMATCH");
  expect(await check({ signature: "v1,AAAA" })).toBe("SIGNATURE_MISMATCH");
  expect(await check({ signature: null })).toBe("HEADERS_MISSING");
  expect(await check({ secret: "whsec_" })).toBe("SECRET_INVALID");
  expect(await check({ secret: "whsec_not base64!" })).toBe("SECRET_INVALID");
});

test("a secret given without its whsec_ prefix works the same", async () => {
  expect(await check({ secret: SVIX_EXAMPLE.secret.slice("whsec_".length) })).toBeNull();
});

test("a request more than five minutes off is refused, either way", async () => {
  expect(await check({ now: AT_EXAMPLE + 5 * 60_000 })).toBeNull();
  expect(await check({ now: AT_EXAMPLE + 5 * 60_000 + 1 })).toBe("TIMESTAMP_OUT_OF_RANGE");
  expect(await check({ now: AT_EXAMPLE - 5 * 60_000 - 1 })).toBe("TIMESTAMP_OUT_OF_RANGE");
});

test("a secret that can't be read can't sign", async () => {
  await expect(webhookSignature({ content: "x", secret: "whsec_" })).rejects.toThrow(
    "whsec_<base64>",
  );
});
