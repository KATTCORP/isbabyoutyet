/**
 * Encryption for the few values nobody should be able to read in the Convex
 * dashboard: a participant's personnummer and the seller's organisation
 * number (a sole trader's is her personnummer). The database only ever holds
 * the sealed text; see the backend README's "Personal data" section.
 *
 * AES-256-GCM through WebCrypto, which Convex functions, Node and browsers
 * all have. Each value gets its own random 96-bit IV, and GCM's tag makes a
 * changed or truncated value fail to open instead of opening as nonsense.
 *
 * Sealed text is `v1.<iv>.<ciphertext and tag>`, both parts base64url. The
 * version names the scheme and the key (`PERSONAL_DATA_KEY`), so a later key
 * or scheme can be added as `v2` while `v1` values still open.
 *
 * Nothing here logs, and no error carries a key, a plaintext or a sealed
 * value.
 */

const VERSION = "v1";
const KEY_BYTES = 32;
const IV_BYTES = 12;
/** GCM appends a 16-byte tag, so sealed bytes are never shorter. */
const TAG_BYTES = 16;

/** A value that can't be sealed or opened. Its message never includes the value or the key. */
export class PersonalDataCryptoError extends Error {
  override readonly name = "PersonalDataCryptoError";
}

function toBase64Url(bytes: Uint8Array) {
  const binary = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** Bytes from base64 or base64url, padded or not; `null` when it is neither. */
function fromBase64(text: string) {
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) {
    return null;
  }
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return Uint8Array.from(binary, (character) => character.codePointAt(0) ?? 0);
  } catch {
    return null;
  }
}

/**
 * Why `encoded` can't be the encryption key, or `null` when it can: it must
 * be 32 random bytes written as base64 (`openssl rand -base64 32`). The
 * message never repeats the value.
 */
export function personalDataKeyProblem(encoded: string | undefined): string | null {
  if (encoded === undefined || encoded.trim().length === 0) {
    return "PERSONAL_DATA_KEY is not set";
  }
  const bytes = fromBase64(encoded.trim());
  if (bytes?.length !== KEY_BYTES) {
    return "PERSONAL_DATA_KEY must be 32 bytes as base64 (make one with `openssl rand -base64 32`)";
  }
  return null;
}

/** The AES-256-GCM key `encoded` (base64 of 32 bytes) stands for. */
export async function importPersonalDataKey(encoded: string | undefined): Promise<CryptoKey> {
  const problem = personalDataKeyProblem(encoded);
  const bytes = encoded === undefined ? null : fromBase64(encoded.trim());
  if (problem !== null || bytes === null) {
    throw new PersonalDataCryptoError(problem ?? "PERSONAL_DATA_KEY is not valid");
  }
  return await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** A key and the text to seal with it. */
export type SealInput = { readonly key: CryptoKey; readonly plaintext: string };

/** A key and the sealed text to open with it. */
export type OpenInput = { readonly key: CryptoKey; readonly sealed: string };

/** Seals `plaintext`. Sealing the same text twice gives two different results. */
export async function sealPersonalData(input: SealInput): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const sealed = await crypto.subtle.encrypt(
    { iv, name: "AES-GCM" },
    input.key,
    new TextEncoder().encode(input.plaintext),
  );
  return [VERSION, toBase64Url(iv), toBase64Url(new Uint8Array(sealed))].join(".");
}

/**
 * Opens what {@link sealPersonalData} made. Throws a
 * {@link PersonalDataCryptoError} when the text isn't sealed text, was
 * changed, or was sealed with another key.
 */
export async function openPersonalData(input: OpenInput): Promise<string> {
  const [version, ivPart, sealedPart, ...rest] = input.sealed.split(".");
  if (version !== VERSION || rest.length > 0) {
    throw new PersonalDataCryptoError("Not a sealed value this version can open");
  }
  const iv = fromBase64(ivPart ?? "");
  const sealed = fromBase64(sealedPart ?? "");
  if (iv?.length !== IV_BYTES || sealed === null || sealed.length < TAG_BYTES) {
    throw new PersonalDataCryptoError("The sealed value is malformed");
  }
  const opened = await crypto.subtle
    .decrypt({ iv, name: "AES-GCM" }, input.key, sealed)
    .catch(() => null);
  if (opened === null) {
    throw new PersonalDataCryptoError(
      "The sealed value could not be opened: it was changed, or sealed with another key",
    );
  }
  return new TextDecoder().decode(opened);
}

/**
 * The key local backends, tests and Vercel previews without a key of their
 * own use. It is public (this repo is), so it protects nothing: production
 * must have its own, and both the deploy and the functions refuse this one
 * there.
 */
export const DEV_PERSONAL_DATA_KEY = "c3Ryb25nYnlzb2ZpZS1sb2NhbC1kZXYta2V5LTAwMDA=";
