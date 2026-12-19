/**
 * Sealing and opening personal data (the seller's organisation number, a
 * booking's page token) with this deployment's key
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

/** `plaintext` as sealed text, the only form personal data is stored in. */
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
