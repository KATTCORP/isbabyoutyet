/**
 * The key to a booking's own page (`/booking/<token>`): a participant has no
 * account, so whoever holds the token sees the booking. It is 128 random
 * bits (22 characters, like a nanoid), far too many to guess, unlike the
 * booking reference, which is short and printed on receipts.
 *
 * A booking is found by the token's SHA-256 hash, the only form it is looked
 * up by; the token itself is kept sealed (`personalData.ts`), for the links
 * in the participant's emails. It is never logged.
 */
import type { SupportedLocale } from "./i18n";

const TOKEN_BYTES = 16;

/**
 * 16 bytes as base64url without padding: 22 characters. Links sent before
 * tokens were shortened have 43 (32 bytes) and keep working.
 */
const TOKEN_PATTERN = /^(?:[A-Za-z0-9_-]{22}|[A-Za-z0-9_-]{43})$/;

function base64Url(bytes: Uint8Array) {
  const binary = [...bytes].map((byte) => String.fromCodePoint(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** A new token. */
export function newAccessToken() {
  return base64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
}

/** Whether `text` has a token's shape, before anything is hashed or looked up. */
export function isAccessToken(text: string) {
  return TOKEN_PATTERN.test(text);
}

/** The token's SHA-256 hash, as hex: what a booking stores and is found by. */
export async function hashAccessToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Where a booking's page is, in the language it was made in:
 * `<site>/booking/<token>?lang=en`. Without `?lang=` it would open in the
 * browser's language, which needn't be the booking's.
 */
export function bookingPageUrl(opts: { locale: SupportedLocale; siteUrl: string; token: string }) {
  return `${opts.siteUrl.replace(/\/$/, "")}/booking/${opts.token}?lang=${opts.locale}`;
}
