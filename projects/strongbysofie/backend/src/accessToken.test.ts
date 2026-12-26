import { expect, test } from "vitest";
import { bookingPageUrl, hashAccessToken, isAccessToken, newAccessToken } from "./accessToken";

test("a token is 128 random bits as base64url (22 characters), new every time", () => {
  const tokens = Array.from({ length: 50 }, () => newAccessToken());

  expect(new Set(tokens).size).toBe(50);
  for (const token of tokens) {
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(isAccessToken(token)).toBe(true);
  }
});

test("anything else isn't a token", () => {
  for (const text of [
    "",
    "K7QXMP",
    "a".repeat(21),
    "a".repeat(23),
    "a".repeat(42),
    "a".repeat(44),
    `${"a".repeat(21)}/`,
  ]) {
    expect(isAccessToken(text)).toBe(false);
  }
});

test("a link sent before tokens were shortened (43 characters) still has a token's shape", () => {
  expect(isAccessToken("a".repeat(43))).toBe(true);
});

test("the hash is SHA-256 in hex, the same for the same token", async () => {
  expect(await hashAccessToken("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  const token = newAccessToken();
  expect(await hashAccessToken(token)).toBe(await hashAccessToken(token));
  expect(await hashAccessToken(token)).not.toBe(await hashAccessToken(newAccessToken()));
});

test("the page's address is the site's, in the booking's language", () => {
  expect(bookingPageUrl({ locale: "sv", siteUrl: "https://strongbysofie.se", token: "t" })).toBe(
    "https://strongbysofie.se/booking/t?lang=sv",
  );
  expect(bookingPageUrl({ locale: "en", siteUrl: "https://strongbysofie.se/", token: "t" })).toBe(
    "https://strongbysofie.se/booking/t?lang=en",
  );
});
