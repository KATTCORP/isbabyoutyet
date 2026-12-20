/**
 * A `sessionStorage`-shaped store kept in cookies, so the server can read
 * it too: on the server from the request's `Cookie` header, in the browser
 * from `document.cookie`. `session` picks the side with Start's
 * `createIsomorphicFn`; `createCookieSession` takes the side as a seam.
 *
 * Session cookies (no `Expires`), `Path=/`, `SameSite=Lax`, `Secure` over
 * HTTPS. Never `HttpOnly`: the browser writes them. The server only reads:
 * it never sends `Set-Cookie`, so it can't overwrite what the browser wrote
 * after the request left (and a response with `Set-Cookie` is never shared
 * by the CDN anyway).
 */
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

/** The `Storage` calls a draft needs, plus the keys (for `clearFormDrafts`). */
export type SessionStore = {
  getItem: (key: string) => string | null;
  /** Every key there is a cookie for, decoded. */
  keys: () => Array<string>;
  removeItem: (key: string) => void;
  /**
   * Throws a `QuotaExceededError` `DOMException`, as `sessionStorage` does,
   * when the cookie would be over {@link MAX_COOKIE_BYTES} or all cookies
   * the browser can see over {@link MAX_TOTAL_BYTES}.
   */
  setItem: (key: string, value: string) => void;
};

/** One side's cookies: the `Cookie` header as it reads, and how to set one. */
export type CookieJar = {
  /** `document.cookie`, or the request's `Cookie` header. */
  read: () => string;
  /** Whether cookies get `Secure`: the page is on HTTPS. */
  secure: boolean;
  /** Sets one cookie (`name=value; Path=/; …`); `null` where nothing can be set (the server). */
  write: ((cookie: string) => void) | null;
};

/**
 * A cookie's name and value, encoded, at most: under the 4096 bytes every
 * browser keeps per cookie (RFC 6265 asks for at least that much).
 */
export const MAX_COOKIE_BYTES = 4000;

/**
 * Every cookie the browser can see, at most, after a write. Node's HTTP
 * server refuses requests whose headers are over 16 KiB in all (Vercel's
 * limit is 32 KB for the `Cookie` header alone), and the `HttpOnly` session
 * cookies the browser can't see come on top.
 */
export const MAX_TOTAL_BYTES = 8000;

/** `name=value` pairs of a `Cookie` header, names decoded, values as sent. */
export function parseCookieHeader(header: string): Array<[name: string, value: string]> {
  return header.split(";").flatMap((pair): Array<[string, string]> => {
    const at = pair.indexOf("=");
    if (at <= 0) {
      return [];
    }
    try {
      return [[decodeURIComponent(pair.slice(0, at).trim()), pair.slice(at + 1).trim()]];
    } catch {
      return [];
    }
  });
}

/** UTF-8, then base64url: the shortest encoding a cookie value can carry for JSON. */
function encodeValue(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** The value {@link encodeValue} made, or `null` for one it did not. */
function decodeValue(encoded: string) {
  try {
    const binary = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** A store over the cookies `jar()` gives: called on each use, so it reads the current side. */
export function createCookieSession(jar: () => CookieJar): SessionStore {
  const find = (key: string) => parseCookieHeader(jar().read()).find(([name]) => name === key);
  return {
    getItem: (key) => {
      const found = find(key);
      return found === undefined ? null : decodeValue(found[1]);
    },
    keys: () => parseCookieHeader(jar().read()).map(([name]) => name),
    removeItem: (key) => {
      const cookies = jar();
      if (cookies.write === null || find(key) === undefined) {
        return;
      }
      cookies.write(`${encodeURIComponent(key)}=; Path=/; Max-Age=0; SameSite=Lax`);
    },
    setItem: (key, value) => {
      const cookies = jar();
      if (cookies.write === null) {
        return;
      }
      const name = encodeURIComponent(key);
      const pair = `${name}=${encodeValue(value)}`;
      const others = cookies
        .read()
        .split(";")
        .map((other) => other.trim())
        .filter((other) => other !== "" && !other.startsWith(`${name}=`));
      const total = [...others, pair].join("; ").length;
      if (pair.length > MAX_COOKIE_BYTES || total > MAX_TOTAL_BYTES) {
        throw new DOMException(`Cookie ${key} would not fit`, "QuotaExceededError");
      }
      cookies.write(`${pair}; Path=/; SameSite=Lax${cookies.secure ? "; Secure" : ""}`);
    },
  };
}

/** The browser's cookies. */
export function documentCookieJar(): CookieJar {
  return {
    read: () => document.cookie,
    secure: window.location.protocol === "https:",
    write: (cookie) => {
      // oxlint-disable-next-line unicorn/no-document-cookie -- the store is cookies, written by the browser
      document.cookie = cookie;
    },
  };
}

/** The browser's cookies, for code that only runs there (`clearFormDrafts`, tests). */
export const documentSession = createCookieSession(documentCookieJar);

/**
 * The cookies of the side it runs on: the request's while the server
 * renders, the browser's after. Start's compiler keeps one side per bundle.
 */
export const session = createCookieSession(
  createIsomorphicFn()
    // Read-only: Start's request helpers, inline so the client bundle drops them.
    .server((): CookieJar => ({
      read: () => getRequestHeader("cookie") ?? "",
      secure: true,
      write: null,
    }))
    .client(documentCookieJar),
);
