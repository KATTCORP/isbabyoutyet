import { expect, test } from "vitest";
import { bookingPageUrl, hashAccessToken, isAccessToken, newAccessToken } from "./accessToken";

test("a token is 256 random bits as base64url, new every time", () => {
  const tokens = Array.from({ length: 50 }, () => newAccessToken());

  expect(new Set(tokens).size).toBe(50);
  for (const token of tokens) {
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isAccessToken(token)).toBe(true);
  }
});

test("anything else isn't a token", () => {
  for (const text of ["", "SBS7KQ2MXHP", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}/`]) {
    expect(isAccessToken(text)).toBe(false);
  }
});

test("the hash is SHA-256 in hex, the same for the same token", async () => {
  expect(await hashAccessToken("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  const token = newAccessToken();
  expect(await hashAccessToken(token)).toBe(await hashAccessToken(token));
  expect(await hashAccessToken(token)).not.toBe(await hashAccessToken(newAccessToken()));
});

test("the page's address is the site's, with or without a trailing slash", () => {
  expect(bookingPageUrl({ siteUrl: "https://strongbysofie.se", token: "t" })).toBe(
    "https://strongbysofie.se/booking/t",
  );
  expect(bookingPageUrl({ siteUrl: "https://strongbysofie.se/", token: "t" })).toBe(
    "https://strongbysofie.se/booking/t",
  );
});
