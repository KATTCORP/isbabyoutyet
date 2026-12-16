import { expect, test } from "vitest";
import { hasSessionCookie } from "./session-cookie";

test("a Better Auth cookie, with or without the secure prefix, may carry a session", () => {
  expect(hasSessionCookie("better-auth.session_token=abc")).toBe(true);
  expect(hasSessionCookie("PARAGLIDE_LOCALE=sv; __Secure-better-auth.convex_jwt=a.b.c")).toBe(true);
});

test("no cookie, or only other cookies, is anonymous", () => {
  expect(hasSessionCookie(undefined)).toBe(false);
  expect(hasSessionCookie(null)).toBe(false);
  expect(hasSessionCookie("PARAGLIDE_LOCALE=sv")).toBe(false);
});
