/**
 * The visitor's address, from a web app that Convex can't get it from.
 *
 * Better Auth counts its rate limits by address, and Convex tells it the
 * address its own caller has. Every Cloudflare Worker calls from the same one:
 * all visitors would share one limit, and three wrong passwords would lock
 * everyone out. So the Worker names the visitor's address in a header, signed
 * with the secret both have, because anyone can call Convex directly.
 */
export const CLIENT_IP_HEADER = "x-client-ip";

async function hmacKey(secret: string) {
  return await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign", "verify"],
  );
}

/** Says what is signed, so that no other signature made with the secret passes for one. */
function signedText(ip: string) {
  return new TextEncoder().encode(`isbabyoutyet:client-ip:v1:${ip}`);
}

/** The header's value: the address, a space and the signature in hex. */
export async function signClientIp(opts: { ip: string; secret: string }) {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(opts.secret),
    signedText(opts.ip),
  );
  const hex = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0"));
  return `${opts.ip} ${hex.join("")}`;
}

/** The address in the header's value, or `null` unless it was signed with `secret`. */
export async function readClientIp(opts: { header: string; secret: string }) {
  const [, ip, hex] = /^(\S+) ((?:[0-9a-f]{2})+)$/.exec(opts.header) ?? [];
  // Web Crypto takes no empty key.
  if (opts.secret === "") {
    return null;
  }
  if (ip === undefined || hex === undefined) {
    return null;
  }
  const signature = Uint8Array.from(hex.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
  const isSigned = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(opts.secret),
    signature,
    signedText(ip),
  );
  return isSigned ? ip : null;
}
