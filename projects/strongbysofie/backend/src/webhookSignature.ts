/**
 * Checks that a webhook request comes from Resend. Resend signs its
 * webhooks the way Svix does (https://docs.svix.com/receiving/verifying-payloads/how-manual):
 *
 * - the secret is `whsec_<base64 key>`;
 * - the signed text is `<svix-id>.<svix-timestamp>.<raw body>`;
 * - `svix-signature` lists one or more `v1,<base64 HMAC-SHA256>`, space
 *   separated (several while a secret is being rotated); one must match;
 * - `svix-timestamp` (seconds) must be within five minutes of now, so an
 *   old request can't be replayed.
 *
 * WebCrypto only, so it runs in Convex's default runtime.
 */

/** How far `svix-timestamp` may be from now. */
export const WEBHOOK_TOLERANCE_MS = 5 * 60_000;

const SECRET_PREFIX = "whsec_";

/** The three `svix-*` headers, as the request had them (`null` when missing). */
export type WebhookSignatureHeaders = {
  readonly id: string | null;
  readonly signature: string | null;
  readonly timestamp: string | null;
};

/** A request to check against the endpoint's signing secret. */
export type SignedWebhook = {
  /** The raw body, exactly as received: parsing and re-serialising breaks the signature. */
  readonly body: string;
  readonly headers: WebhookSignatureHeaders;
  /** Now, in ms. */
  readonly now: number;
  /** The endpoint's signing secret, `whsec_…`. */
  readonly secret: string;
};

/** Why a request was refused; `null` from {@link webhookSignatureProblem} when it is genuine. */
export type WebhookSignatureProblem =
  | "HEADERS_MISSING"
  | "SECRET_INVALID"
  | "SIGNATURE_MISMATCH"
  | "TIMESTAMP_OUT_OF_RANGE";

function base64ToBytes(base64: string) {
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function bytesToBase64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}

function secretKeyBytes(secret: string) {
  const encoded = secret.startsWith(SECRET_PREFIX) ? secret.slice(SECRET_PREFIX.length) : secret;
  try {
    const bytes = base64ToBytes(encoded);
    return bytes.length > 0 ? bytes : null;
  } catch {
    return null;
  }
}

/** Equal strings, compared in time that doesn't depend on where they differ. */
function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < a.length; index++) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}

/** `v1,<base64>` for `content` under the secret's key: what `svix-signature` lists. */
export async function webhookSignature(opts: { content: string; secret: string }) {
  const keyBytes = secretKeyBytes(opts.secret);
  if (keyBytes === null) {
    throw new Error("The webhook signing secret isn't whsec_<base64>");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(opts.content));
  return `v1,${bytesToBase64(new Uint8Array(mac))}`;
}

/**
 * `null` when the request is signed with `secret` and recent; otherwise
 * why not. Never throws.
 */
export async function webhookSignatureProblem(
  webhook: SignedWebhook,
): Promise<WebhookSignatureProblem | null> {
  const { id, signature, timestamp } = webhook.headers;
  if (!id || !signature || !timestamp) {
    return "HEADERS_MISSING";
  }
  if (secretKeyBytes(webhook.secret) === null) {
    return "SECRET_INVALID";
  }
  const seconds = Number(timestamp);
  if (
    !/^\d+$/u.test(timestamp) ||
    Math.abs(webhook.now - seconds * 1000) > WEBHOOK_TOLERANCE_MS
  ) {
    return "TIMESTAMP_OUT_OF_RANGE";
  }
  const expected = await webhookSignature({
    content: `${id}.${timestamp}.${webhook.body}`,
    secret: webhook.secret,
  });
  const matches = signature.split(" ").some((candidate) => timingSafeEqual(candidate, expected));
  return matches ? null : "SIGNATURE_MISMATCH";
}
