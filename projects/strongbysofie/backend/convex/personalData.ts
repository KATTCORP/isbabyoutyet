/**
 * Sealing and opening personnummer with this deployment's key
 * (`PERSONAL_DATA_KEY`; see `src/personalDataCrypto.ts` and the backend
 * README's "Personal data" section). Never logs a value, sealed or not.
 */
import {
  DEV_PERSONAL_DATA_KEY,
  importPersonalDataKey,
  openPersonalData,
  sealPersonalData,
} from "../src/personalDataCrypto";
import { env } from "./_generated/server";

/**
 * This deployment's key. Throws when it is missing or malformed, and when
 * production was given the public development key.
 */
async function personalDataKey() {
  const encoded = env.PERSONAL_DATA_KEY;
  if (env.VERCEL_ENV === "production" && encoded?.trim() === DEV_PERSONAL_DATA_KEY) {
    throw new Error("PERSONAL_DATA_KEY is the public development key; production needs its own");
  }
  return await importPersonalDataKey(encoded);
}

/** `plaintext` as sealed text, the only form a personnummer is stored in. */
export async function sealWithDeploymentKey(plaintext: string) {
  return await sealPersonalData({ key: await personalDataKey(), plaintext });
}

/** Sealed text, and a name for it in the logs should it not open (never the value). */
export type SealedField = { readonly sealed: string; readonly what: string };

/**
 * Opens each of `fields`, in order. One that doesn't open (the deployment's
 * key changed since it was sealed) is `null` and logged by name, so an
 * admin page still shows everything else.
 */
export async function openWithDeploymentKey(fields: ReadonlyArray<SealedField>) {
  const key = await personalDataKey();
  return await Promise.all(
    fields.map(async (field) => {
      const opened = await openPersonalData({ key, sealed: field.sealed }).catch(() => null);
      if (opened === null) {
        console.error("personal_data.unreadable", { what: field.what });
      }
      return opened;
    }),
  );
}

/**
 * A stand-in for a personnummer that can't be turned back into it: its
 * HMAC-SHA-256 under this deployment's key, base64url. What the booking
 * rate limit per person is keyed by (`bookings.ts`), so the limiter's own
 * table never holds a personnummer. A plain hash wouldn't do: there are few
 * enough personnummer to try them all.
 */
export async function personPseudonym(personalNumber: string) {
  const encoded = env.PERSONAL_DATA_KEY ?? "";
  // `personalDataKey` checks the key first, so a missing or malformed one throws there.
  await personalDataKey();
  const raw = Uint8Array.from(atob(encoded.trim()), (char) => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", raw, { hash: "SHA-256", name: "HMAC" }, false, [
    "sign",
  ]);
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`booking-rate-limit:${personalNumber}`),
  );
  return btoa(String.fromCodePoint(...new Uint8Array(mac)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
