import { expect, test } from "vitest";
import {
  buildPaymentRequestBody,
  callbackInstructionId,
  createPaymentRequestUrl,
  instructionIdFromUuid,
  parseCreateResponse,
  parsePaymentRequest,
  parseRetrieveResponse,
  retrievePaymentRequestUrl,
  swishAmount,
  swishCallbackUrl,
  swishMessage,
} from "./paymentRequest";
import type { RemotePaymentRequest } from "./paymentRequest";
import type { JsonObject } from "@workspace/runtime/json";

const ID = "0123456789ABCDEF0123456789ABCDEF";

test("instruction ids are UUIDs without dashes, uppercase", () => {
  expect(instructionIdFromUuid("01234567-89ab-cdef-0123-456789abcdef")).toBe(ID);
  expect(() => instructionIdFromUuid("nope")).toThrow("Not a UUID");
});

test("amounts have two decimals", () => {
  expect(swishAmount(960)).toBe("960.00");
  expect(swishAmount(1299.5)).toBe("1299.50");
  expect(() => swishAmount(0)).toThrow("Swish can't take 0 SEK");
});

test("messages keep only what Swish accepts", () => {
  expect(swishMessage("Mammaträning vår 💕")).toBe("Mammaträning vår");
  expect(swishMessage("Tjejträning – höst & vinter")).toBe("Tjejträning - höst vinter");
  expect(swishMessage("Café “Muay” Thai: ÅÄÖ!")).toBe('Cafe "Muay" Thai: ÅÄÖ!');
  expect(swishMessage("x".repeat(80))).toHaveLength(50);
});

test("the body never cuts the booking reference", () => {
  const body = buildPaymentRequestBody({
    amountSek: 960,
    callbackUrl: "https://x.convex.site/swish/callback",
    courseTitle: "Mammaträning med en väldigt lång titel som inte får plats 🥊",
    payeeAlias: "1234679304",
    reference: "SBSABCDEFGH",
  });
  expect(body).toEqual({
    amount: "960.00",
    callbackUrl: "https://x.convex.site/swish/callback",
    currency: "SEK",
    message: "Mammaträning med en väldigt lång titel SBSABCDEFGH",
    payeeAlias: "1234679304",
    payeePaymentReference: "SBSABCDEFGH",
  });
  expect(body.message.length).toBeLessThanOrEqual(50);
});

test("urls", () => {
  const api = "https://mss.cpc.getswish.net/swish-cpcapi/";
  expect(createPaymentRequestUrl(api, ID)).toBe(
    `https://mss.cpc.getswish.net/swish-cpcapi/api/v2/paymentrequests/${ID}`,
  );
  expect(retrievePaymentRequestUrl(api, ID)).toBe(
    `https://mss.cpc.getswish.net/swish-cpcapi/api/v1/paymentrequests/${ID}`,
  );
  expect(swishCallbackUrl("https://x.convex.site")).toBe("https://x.convex.site/swish/callback");
});

test("a 201 with a token is created; errors come back as Swish sent them", () => {
  expect(parseCreateResponse({ body: "", status: 201, token: "abc" })).toEqual({
    kind: "created",
    token: "abc",
  });
  expect(
    parseCreateResponse({
      body: JSON.stringify([{ errorCode: "RP03", errorMessage: "Callback URL is missing" }]),
      status: 422,
      token: null,
    }),
  ).toEqual({
    errors: [{ errorCode: "RP03", errorMessage: "Callback URL is missing" }],
    kind: "rejected",
  });
  expect(parseCreateResponse({ body: "<html>", status: 500, token: null })).toEqual({
    errors: [{ errorCode: "HTTP_500", errorMessage: "<html>" }],
    kind: "rejected",
  });
  expect(parseCreateResponse({ body: "", status: 201, token: null })).toMatchObject({
    errors: [{ errorCode: "NO_TOKEN" }],
  });
});

const PAID_JSON: JsonObject = {
  amount: 960,
  callbackUrl: "https://x.convex.site/swish/callback",
  currency: "SEK",
  dateCreated: "2026-12-14T22:00:00.000Z",
  datePaid: "2026-12-14T22:00:04.000Z",
  errorCode: null,
  errorMessage: null,
  id: ID,
  message: "Mammaträning vår SBSABCDEFGH",
  payeeAlias: "1234679304",
  payeePaymentReference: "SBSABCDEFGH",
  payerAlias: "46701234567",
  paymentReference: "1E2FC19E5E5E4E18916609B7F8911C12",
  status: "PAID",
};

const PAID: RemotePaymentRequest = {
  amount: 960,
  currency: "SEK",
  datePaid: "2026-12-14T22:00:04.000Z",
  errorCode: null,
  errorMessage: null,
  id: ID,
  payeeAlias: "1234679304",
  payeePaymentReference: "SBSABCDEFGH",
  payerAlias: "46701234567",
  paymentReference: "1E2FC19E5E5E4E18916609B7F8911C12",
  status: "PAID",
};

test("reads a payment request", () => {
  expect(parsePaymentRequest(PAID_JSON)).toEqual(PAID);
  expect(parsePaymentRequest({ ...PAID_JSON, amount: "960.00" })).toEqual(PAID);
  expect(parsePaymentRequest({ ...PAID_JSON, status: "WHATEVER" })).toBeNull();
  expect(parsePaymentRequest([])).toBeNull();
});

test("reads a GET answer", () => {
  expect(
    parseRetrieveResponse({ body: JSON.stringify(PAID_JSON), status: 200, token: null }),
  ).toEqual({ kind: "found", request: PAID });
  expect(parseRetrieveResponse({ body: "", status: 404, token: null })).toEqual({
    kind: "not_found",
  });
  expect(parseRetrieveResponse({ body: "oops", status: 500, token: null })).toMatchObject({
    kind: "failed",
  });
});

test("a callback body only yields a well-formed id", () => {
  expect(callbackInstructionId(JSON.stringify(PAID_JSON))).toBe(ID);
  expect(callbackInstructionId(JSON.stringify({ id: ID.toLowerCase() }))).toBe(ID);
  expect(callbackInstructionId(JSON.stringify({ id: "../../etc" }))).toBeNull();
  expect(callbackInstructionId("not json")).toBeNull();
});
