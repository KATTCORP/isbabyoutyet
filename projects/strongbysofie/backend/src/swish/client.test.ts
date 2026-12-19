import { expect, test } from "vitest";
import { createFakeSwishClient, decodePem, swishConfigFromEnv } from "./client";
import type { SwishEnv } from "./client";
import type { SentPaymentRequest } from "./paymentRequest";

const SENT: SentPaymentRequest = {
  body: {
    amount: "960.00",
    callbackUrl: "https://x.convex.site/swish/callback",
    currency: "SEK",
    message: "Mammaträning vår SBSABCDEFGH",
    payeeAlias: "1234679304",
    payeePaymentReference: "SBSABCDEFGH",
  },
  instructionId: "0123456789ABCDEF0123456789ABCDEF",
  requestedAt: 1_000_000,
};

test("the fake accepts every request and reports it paid after three seconds", async () => {
  let now = SENT.requestedAt;
  const fake = createFakeSwishClient(() => now);

  expect(await fake.create(SENT)).toEqual({
    kind: "created",
    token: "fake-0123456789abcdef0123456789abcdef",
  });
  now += 2999;
  expect(await fake.retrieve(SENT)).toMatchObject({ request: { status: "CREATED" } });
  now += 1;
  expect(await fake.retrieve(SENT)).toMatchObject({
    request: { amount: 960, payeeAlias: "1234679304", status: "PAID" },
  });
});

const PEM = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n";
const CHAIN = `${PEM}${PEM}`;
const KEY = "-----BEGIN PRIVATE KEY-----\nMIIE\n-----END PRIVATE KEY-----\n";

const TLS_ENV: SwishEnv = {
  SWISH_API_URL: "https://mss.cpc.getswish.net/swish-cpcapi",
  SWISH_CERT_PEM: CHAIN,
  SWISH_KEY_PEM: btoa(KEY),
  SWISH_SERVER_CA_PEM: PEM,
};

test("SWISH_API_URL=fake needs no certificate", () => {
  expect(
    swishConfigFromEnv({
      SWISH_API_URL: "fake",
      SWISH_CERT_PEM: undefined,
      SWISH_KEY_PEM: undefined,
      SWISH_SERVER_CA_PEM: undefined,
    }),
  ).toEqual({ kind: "fake" });
});

test("a real Swish needs every variable", () => {
  expect(swishConfigFromEnv(TLS_ENV)).toEqual({
    kind: "tls",
    tls: {
      apiUrl: "https://mss.cpc.getswish.net/swish-cpcapi",
      caPem: PEM.trim(),
      certPem: CHAIN.trim(),
      keyPem: KEY,
    },
  });
  expect(() => swishConfigFromEnv({ ...TLS_ENV, SWISH_KEY_PEM: " " })).toThrow(
    "SWISH_KEY_PEM is not set",
  );
  expect(() => swishConfigFromEnv({ ...TLS_ENV, SWISH_CERT_PEM: "nope" })).toThrow(
    "SWISH_CERT_PEM is neither PEM nor base64 of PEM",
  );
});

test("PEM variables may hold PEM text or base64 of it", () => {
  expect(decodePem("SWISH_SERVER_CA_PEM", PEM)).toBe(PEM);
  expect(decodePem("SWISH_KEY_PEM", btoa(KEY))).toBe(KEY);
  expect(() => decodePem("SWISH_CERT_PEM", btoa("not a pem"))).toThrow(
    "SWISH_CERT_PEM is neither PEM nor base64 of PEM",
  );
});
