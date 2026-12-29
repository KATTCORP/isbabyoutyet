import { createECDH } from "node:crypto";

type VapidKeys = { privateKey: string; publicKey: string };

/**
 * The Web Push (VAPID) key pair of a random 32-byte seed, given in hex. The
 * private key is the seed itself: Node's `getPrivateKey()` drops leading zero
 * bytes, and `web-push` refuses a key that is not 32 bytes long.
 */
export function vapidKeysOf(seed: string): VapidKeys {
  const privateKey = Buffer.from(seed, "hex");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(privateKey);
  return {
    privateKey: privateKey.toString("base64url"),
    publicKey: ecdh.getPublicKey("base64url"),
  };
}
