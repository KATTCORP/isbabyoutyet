import { createServerEntry } from "@tanstack/react-start/server";
import { expect, test } from "vitest";

import {
  createCookieSession,
  documentSession,
  MAX_COOKIE_BYTES,
  parseCookieHeader,
  session,
  type CookieJar,
} from "./session.js";

/** A jar kept as a browser would keep it, and every cookie set, in order. */
type FakeJar = { jar: CookieJar; written: Array<string> };

/** A jar over a plain string, as a browser would keep it: what was set, in order. */
function fakeJar(secure: boolean): FakeJar {
  const cookies = new Map<string, string>();
  const written: Array<string> = [];
  const jar: CookieJar = {
    read: () => [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
    secure,
    write: (cookie) => {
      written.push(cookie);
      const [pair = "", ...attributes] = cookie.split("; ");
      const at = pair.indexOf("=");
      if (attributes.includes("Max-Age=0")) {
        cookies.delete(pair.slice(0, at));
      } else {
        cookies.set(pair.slice(0, at), pair.slice(at + 1));
      }
    },
  };
  return { jar, written };
}

test("keeps text in cookies, as sessionStorage would, and lists the keys", () => {
  const { jar, written } = fakeJar(true);
  const store = createCookieSession(() => jar);

  store.setItem("form-draft:booking:1", '{"name":"Åsa Öberg ❤️"}');
  store.setItem("other", "x");

  expect(store.getItem("form-draft:booking:1")).toBe('{"name":"Åsa Öberg ❤️"}');
  expect(store.keys()).toEqual(["form-draft:booking:1", "other"]);
  expect(store.getItem("missing")).toBeNull();
  // A session cookie: no Expires, no Max-Age; never HttpOnly (the browser writes it).
  expect(written[0]).toMatch(/^form-draft%3Abooking%3A1=[\w-]+; Path=\/; SameSite=Lax; Secure$/);

  store.removeItem("other");
  expect(store.keys()).toEqual(["form-draft:booking:1"]);
  expect(written.at(-1)).toBe("other=; Path=/; Max-Age=0; SameSite=Lax");
});

test("over plain HTTP (local dev) a cookie is not Secure, or the browser would drop it", () => {
  const { jar, written } = fakeJar(false);
  createCookieSession(() => jar).setItem("a", "b");
  expect(written[0]).toBe("a=Yg; Path=/; SameSite=Lax");
});

test("a value too big for a cookie throws as a full sessionStorage does, and sets nothing", () => {
  const { jar, written } = fakeJar(true);
  const store = createCookieSession(() => jar);

  // base64url makes 3 bytes 4: this is just over the limit.
  expect(() => store.setItem("big", "x".repeat((MAX_COOKIE_BYTES / 4) * 3))).toThrow(
    expect.objectContaining({ name: "QuotaExceededError" }),
  );
  expect(written).toEqual([]);
});

test("all cookies together stay under the budget", () => {
  const { jar } = fakeJar(true);
  const store = createCookieSession(() => jar);
  const third = "x".repeat(2000);

  store.setItem("one", third);
  store.setItem("two", third);
  store.setItem("two", third); // Replacing one counts it once.
  expect(() => store.setItem("three", third)).toThrow(
    expect.objectContaining({ name: "QuotaExceededError" }),
  );
});

test("the server's side only reads: a jar without write sets and removes nothing", () => {
  const store = createCookieSession(() => ({
    read: () => "form-draft%3Asignup=eyJhIjoxfQ; better-auth.session=abc",
    secure: true,
    write: null,
  }));

  expect(store.getItem("form-draft:signup")).toBe('{"a":1}');
  store.setItem("form-draft:signup", "changed");
  store.removeItem("form-draft:signup");
  expect(store.getItem("form-draft:signup")).toBe('{"a":1}');
});

test("a cookie this store did not write reads as nothing", () => {
  const store = createCookieSession(() => ({ read: () => "x=%%%; y=", secure: true, write: null }));
  expect(store.getItem("x")).toBeNull();
  expect(parseCookieHeader("=a; ok=1; %E0=2")).toEqual([["ok", "1"]]);
});

test("in the browser it is document.cookie", () => {
  documentSession.setItem("form-draft:test", "hej");
  expect(document.cookie).toContain("form-draft%3Atest=aGVq");
  expect(documentSession.getItem("form-draft:test")).toBe("hej");
  documentSession.removeItem("form-draft:test");
  expect(document.cookie).not.toContain("form-draft");
});

test("on the server, `session` reads the request's cookies and never sets one", async () => {
  // Uncompiled (no Start compiler in Vitest), `createIsomorphicFn` runs its server side.
  const entry = createServerEntry({
    fetch: async () => {
      session.setItem("form-draft:signup", "changed");
      session.removeItem("form-draft:signup");
      return new Response(session.getItem("form-draft:signup") ?? "none");
    },
  });
  const response = await entry.fetch(
    new Request("https://example.test/admin", { headers: { cookie: "form-draft%3Asignup=aGVq" } }),
    {},
  );

  expect(await response.text()).toBe("hej");
  expect(response.headers.has("set-cookie")).toBe(false);

  const without = await entry.fetch(new Request("https://example.test/admin"), {});
  expect(await without.text()).toBe("none");
});
