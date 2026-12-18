/**
 * Swish Commerce API payment requests, m-commerce flow (no `payerAlias`: the
 * payer opens the Swish app with the token): building what we send and
 * reading what Swish answers. Pure; `convex/swishNode.ts` does the HTTP.
 *
 * - Create: `PUT {apiUrl}/api/v2/paymentrequests/{instructionId}` → 201 with
 *   a `PaymentRequestToken` header, or 4xx with `[{ errorCode, errorMessage }]`.
 * - Read: `GET {apiUrl}/api/v1/paymentrequests/{instructionId}`. Swish also
 *   POSTs the same JSON to the callback URL, which is never trusted: the
 *   callback only triggers a fresh GET.
 */
import { isJsonObjectValue, parseJsonNumber, parseOptionalString } from "@workspace/runtime/json";
import type { JsonObject, JsonValue } from "@workspace/runtime/json";

/** Our id for one payment request: a UUID without dashes, uppercase. */
export const INSTRUCTION_ID_PATTERN = /^[0-9A-F]{32}$/;

export const SWISH_MESSAGE_MAX_LENGTH = 50;

/** The JSON body of a create request. */
export type SwishPaymentRequestBody = {
  readonly amount: string;
  readonly callbackUrl: string;
  readonly currency: "SEK";
  readonly message: string;
  readonly payeeAlias: string;
  readonly payeePaymentReference: string;
};

/** A request as sent: what the Swish clients (`SwishClient`) take. */
export type SentPaymentRequest = {
  readonly body: SwishPaymentRequestBody;
  readonly instructionId: string;
  /** When it was sent (ms since epoch). */
  readonly requestedAt: number;
};

/** A fresh instruction id from `crypto.randomUUID()`. */
export function instructionIdFromUuid(uuid: string) {
  const id = uuid.replaceAll("-", "").toUpperCase();
  if (!INSTRUCTION_ID_PATTERN.test(id)) {
    throw new Error(`Not a UUID: ${uuid}`);
  }
  return id;
}

/** Whole kronor as Swish wants them, `960` → `"960.00"`. */
export function swishAmount(amountSek: number) {
  if (!Number.isFinite(amountSek) || amountSek < 1) {
    throw new Error(`Swish can't take ${amountSek} SEK`);
  }
  return amountSek.toFixed(2);
}

const MESSAGE_ALLOWED = /^[a-zA-Z0-9åäöÅÄÖ :;.,?!()"-]$/;
const DASHES = /[‐‑‒–—―]/g;
const QUOTES = /[“”„«»]/g;
const COMBINING_MARKS = /\p{M}/gu;

function messageCharacter(character: string) {
  if (MESSAGE_ALLOWED.test(character)) {
    return character;
  }
  // é → e, ü → u; å, ä and ö are allowed as they are and never reach here.
  const stripped = character.normalize("NFD").replaceAll(COMBINING_MARKS, "");
  if (stripped.length > 0 && [...stripped].every((part) => MESSAGE_ALLOWED.test(part))) {
    return stripped;
  }
  return /\s/.test(character) ? " " : "";
}

/**
 * Text Swish accepts as a message: letters (å, ä, ö included), digits,
 * space and `:;.,?!()-"`, at most `maxLength` characters. Other letters lose
 * their accents, dashes and quotes become plain ones, the rest (emoji, `&`, …)
 * is dropped.
 */
export function swishMessage(text: string, maxLength: number = SWISH_MESSAGE_MAX_LENGTH) {
  const cleaned = [...text.replaceAll(DASHES, "-").replaceAll(QUOTES, '"')]
    .map(messageCharacter)
    .join("")
    .replaceAll(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, maxLength).trimEnd();
}

/**
 * The create body for a booking. The message is the course title, cut to
 * fit, followed by the booking reference, which is never cut: e.g.
 * `Mammaträning vår SBS7KQ2MXHP`.
 */
export function buildPaymentRequestBody(opts: {
  amountSek: number;
  callbackUrl: string;
  courseTitle: string;
  payeeAlias: string;
  reference: string;
}): SwishPaymentRequestBody {
  const suffix = ` ${opts.reference}`;
  const title = swishMessage(opts.courseTitle, SWISH_MESSAGE_MAX_LENGTH - suffix.length);
  return {
    amount: swishAmount(opts.amountSek),
    callbackUrl: opts.callbackUrl,
    currency: "SEK",
    message: swishMessage(`${title}${suffix}`),
    payeeAlias: opts.payeeAlias,
    payeePaymentReference: opts.reference,
  };
}

function trimTrailingSlash(url: string) {
  return url.replace(/\/+$/, "");
}

/** Where a payment request is created (`PUT`). */
export function createPaymentRequestUrl(apiUrl: string, instructionId: string) {
  return `${trimTrailingSlash(apiUrl)}/api/v2/paymentrequests/${instructionId}`;
}

/** Where a payment request is read (`GET`). */
export function retrievePaymentRequestUrl(apiUrl: string, instructionId: string) {
  return `${trimTrailingSlash(apiUrl)}/api/v1/paymentrequests/${instructionId}`;
}

/** The HTTP route Swish posts status changes to (`convex/http.ts`). */
export const SWISH_CALLBACK_PATH = "/swish/callback";

export function swishCallbackUrl(convexSiteUrl: string) {
  return `${trimTrailingSlash(convexSiteUrl)}${SWISH_CALLBACK_PATH}`;
}

/** One entry of the array Swish answers a rejected request with. */
export type SwishError = {
  readonly errorCode: string;
  readonly errorMessage: string;
};

/** A raw HTTP answer, as the transport hands it over. */
export type SwishHttpResponse = {
  readonly body: string;
  readonly status: number;
  /** The `PaymentRequestToken` header, when there was one. */
  readonly token: string | null;
};

export type SwishCreateResult =
  | { readonly kind: "created"; readonly token: string }
  | { readonly errors: ReadonlyArray<SwishError>; readonly kind: "rejected" };

function parseJsonText(text: string): JsonValue | null {
  try {
    const parsed: JsonValue = JSON.parse(text);
    return parsed;
  } catch {
    return null;
  }
}

function parseSwishErrors(json: JsonValue | null) {
  if (!Array.isArray(json)) {
    return [];
  }
  return json.flatMap((entry): Array<SwishError> => {
    if (!isJsonObjectValue(entry)) {
      return [];
    }
    const errorCode = parseOptionalString(entry.errorCode);
    if (errorCode === null) {
      return [];
    }
    return [{ errorCode, errorMessage: parseOptionalString(entry.errorMessage) ?? "" }];
  });
}

/** Reads the answer to a create (`PUT`). */
export function parseCreateResponse(response: SwishHttpResponse): SwishCreateResult {
  if (response.status === 201 && response.token !== null && response.token.length > 0) {
    return { kind: "created", token: response.token };
  }
  const errors = parseSwishErrors(parseJsonText(response.body));
  if (errors.length > 0) {
    return { errors, kind: "rejected" };
  }
  const errorCode = response.status === 201 ? "NO_TOKEN" : `HTTP_${response.status}`;
  return { errors: [{ errorCode, errorMessage: response.body.slice(0, 200) }], kind: "rejected" };
}

export type SwishRemoteStatus = "CREATED" | "PAID" | "DECLINED" | "ERROR" | "CANCELLED";

const REMOTE_STATUSES = [
  "CREATED",
  "PAID",
  "DECLINED",
  "ERROR",
  "CANCELLED",
] as const satisfies ReadonlyArray<SwishRemoteStatus>;

/** What Swish says about one payment request (the fields we use). */
export type RemotePaymentRequest = {
  /** In kronor, e.g. `960` or `960.5`. */
  readonly amount: number;
  readonly currency: string;
  readonly datePaid: string | null;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly id: string;
  readonly payeeAlias: string;
  readonly payeePaymentReference: string | null;
  readonly payerAlias: string | null;
  /** Swish's own reference for a paid request. */
  readonly paymentReference: string | null;
  readonly status: SwishRemoteStatus;
};

function parseAmount(value: JsonValue | undefined) {
  const number = value === undefined ? null : parseJsonNumber(value);
  if (number !== null) {
    return number;
  }
  const text = parseOptionalString(value);
  const amount = text === null ? Number.NaN : Number(text);
  return Number.isFinite(amount) ? amount : null;
}

function parseRemoteStatus(value: JsonValue | undefined) {
  const text = parseOptionalString(value);
  return REMOTE_STATUSES.find((status) => status === text) ?? null;
}

function optionalText(object: JsonObject, key: string) {
  return parseOptionalString(object[key]);
}

/** A payment request read from Swish (`GET` answer or callback body), or `null`. */
export function parsePaymentRequest(json: JsonValue | null): RemotePaymentRequest | null {
  if (json === null || !isJsonObjectValue(json)) {
    return null;
  }
  const id = optionalText(json, "id");
  const payeeAlias = optionalText(json, "payeeAlias");
  const currency = optionalText(json, "currency");
  const amount = parseAmount(json.amount);
  const status = parseRemoteStatus(json.status);
  if (id === null || payeeAlias === null || currency === null || amount === null || !status) {
    return null;
  }
  return {
    amount,
    currency,
    datePaid: optionalText(json, "datePaid"),
    errorCode: optionalText(json, "errorCode"),
    errorMessage: optionalText(json, "errorMessage"),
    id,
    payeeAlias,
    payeePaymentReference: optionalText(json, "payeePaymentReference"),
    payerAlias: optionalText(json, "payerAlias"),
    paymentReference: optionalText(json, "paymentReference"),
    status,
  };
}

/** The `id` a callback body names, if it looks like one of ours. */
export function callbackInstructionId(bodyText: string) {
  const json = parseJsonText(bodyText);
  if (json === null || !isJsonObjectValue(json)) {
    return null;
  }
  const id = parseOptionalString(json.id)?.toUpperCase() ?? null;
  return id !== null && INSTRUCTION_ID_PATTERN.test(id) ? id : null;
}

export type SwishRetrieveResult =
  | { readonly kind: "found"; readonly request: RemotePaymentRequest }
  | { readonly kind: "not_found" }
  | { readonly kind: "failed"; readonly reason: string };

/** Reads the answer to a `GET`. */
export function parseRetrieveResponse(response: SwishHttpResponse): SwishRetrieveResult {
  if (response.status === 404) {
    return { kind: "not_found" };
  }
  if (response.status !== 200) {
    return { kind: "failed", reason: `HTTP ${response.status}: ${response.body.slice(0, 200)}` };
  }
  const request = parsePaymentRequest(parseJsonText(response.body));
  return request === null
    ? { kind: "failed", reason: "Unreadable payment request" }
    : { kind: "found", request };
}
