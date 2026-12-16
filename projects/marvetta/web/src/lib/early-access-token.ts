/**
 * The early-access cookie's token. While Marvetta is gated (`launch-gate.ts`),
 * entering the coach invite code on `/early-access` sets a cookie that lets
 * this browser past the gate for {@link EARLY_ACCESS_MAX_AGE_SECONDS}.
 *
 * The cookie never holds the code. It holds `v1.<expiry>.<mac>`, where the
 * mac is an HMAC-SHA256 over the expiry and a fingerprint of the current
 * invite code, keyed by the server secret. So a token can't be forged or
 * extended without the secret, and rotating `COACH_INVITE_CODE` locks every
 * browser out again. Web Crypto only, so this module also loads in the
 * browser bundle without pulling in `node:crypto`.
 */

/** About 90 days. */
export const EARLY_ACCESS_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;

export const EARLY_ACCESS_COOKIE = "marvetta_early_access";

const TOKEN_VERSION = "v1";

/** What signing and checking need; `null` when the server has no secret or code. */
export type EarlyAccessSecrets = {
  /** `COACH_INVITE_CODE`: what a visitor types to get in. */
  inviteCode: string;
  /** `BETTER_AUTH_SECRET`: keys the HMAC. */
  signingSecret: string;
};

const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

async function sha256(text: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

/** Compares two equal-length byte strings without leaking where they differ. */
function constantTimeEqual(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (const [index, byte] of left.entries()) {
    difference |= byte ^ (right[index] ?? 0);
  }
  return difference === 0;
}

/**
 * Whether `attempt` is the invite code. Both sides are hashed first, so the
 * compare is constant time and doesn't leak the code's length.
 */
export async function isInviteCode(attempt: string, secrets: EarlyAccessSecrets) {
  const [attemptHash, codeHash] = await Promise.all([
    sha256(attempt.trim()),
    sha256(secrets.inviteCode.trim()),
  ]);
  return constantTimeEqual(attemptHash, codeHash);
}

async function mac(payload: string, secrets: EarlyAccessSecrets) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secrets.signingSecret),
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign"],
  );
  const codeFingerprint = base64Url(await sha256(secrets.inviteCode.trim()));
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`marvetta-early-access.${payload}.${codeFingerprint}`),
  );
  return new Uint8Array(signature);
}

/** A token valid for {@link EARLY_ACCESS_MAX_AGE_SECONDS} from `nowMs`. */
export async function signEarlyAccessToken(opts: { nowMs: number; secrets: EarlyAccessSecrets }) {
  const expiresAt = Math.floor(opts.nowMs / 1000) + EARLY_ACCESS_MAX_AGE_SECONDS;
  const payload = `${TOKEN_VERSION}.${expiresAt}`;
  return `${payload}.${base64Url(await mac(payload, opts.secrets))}`;
}

/**
 * Whether `token` is one {@link signEarlyAccessToken} made with these secrets
 * and it hasn't expired. Anything malformed, forged, expired or signed for
 * an older invite code is `false`.
 */
export async function verifyEarlyAccessToken(
  token: string,
  opts: { nowMs: number; secrets: EarlyAccessSecrets },
) {
  const [version, expiry, signature, ...rest] = token.split(".");
  if (version !== TOKEN_VERSION || !expiry || !signature || rest.length > 0) {
    return false;
  }
  if (!/^\d{1,12}$/.test(expiry)) {
    return false;
  }
  const nowSeconds = Math.floor(opts.nowMs / 1000);
  const expiresAt = Number(expiry);
  if (expiresAt <= nowSeconds || expiresAt > nowSeconds + EARLY_ACCESS_MAX_AGE_SECONDS) {
    return false;
  }
  const expected = base64Url(await mac(`${version}.${expiry}`, opts.secrets));
  return constantTimeEqual(encoder.encode(signature), encoder.encode(expected));
}
