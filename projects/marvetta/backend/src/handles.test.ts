import { describe, expect, test } from "vitest";
import {
  PLACEHOLDER_ALPHABET,
  RESERVED_HANDLES,
  checkHandle,
  generatePlaceholderId,
  isPlaceholderId,
  isReservedHandle,
  slugifyHandle,
} from "./handles";

describe("checkHandle", () => {
  test("accepts and normalizes a good handle", () => {
    expect(checkHandle("  KraftMuayThai ")).toStrictEqual({ handle: "kraftmuaythai", ok: true });
    expect(checkHandle("elin-muaythai")).toStrictEqual({ handle: "elin-muaythai", ok: true });
    expect(checkHandle("abc")).toMatchObject({ ok: true });
    expect(checkHandle("a".repeat(30))).toMatchObject({ ok: true });
  });

  test.each([
    ["ab", "length"],
    ["a".repeat(31), "length"],
    ["kraft_muay", "characters"],
    ["åsa-studio", "characters"],
    ["-kraft", "hyphens"],
    ["kraft-", "hyphens"],
    ["kraft--thai", "hyphens"],
    ["c-7k2m9q", "placeholder"],
    ["c-studio", "placeholder"],
    ["pricing", "reserved"],
    ["Demo", "reserved"],
  ])("refuses %s (%s)", (input, problem) => {
    expect(checkHandle(input)).toStrictEqual({ ok: false, problem });
  });

  test("every reserved word is reserved, and the list covers the app's routes", () => {
    for (const handle of RESERVED_HANDLES) {
      expect(isReservedHandle(handle)).toBe(true);
    }
    expect(RESERVED_HANDLES).toEqual(
      expect.arrayContaining(["auth", "studio", "api", "cal", "help", "manage", "app", "marvetta"]),
    );
    expect(isReservedHandle("kraftmuaythai")).toBe(false);
  });
});

describe("placeholder ids", () => {
  test("are c- plus six characters without look-alikes", () => {
    let calls = 0;
    const id = generatePlaceholderId(() => (calls++ % 7) / 7);
    expect(id).toMatch(/^c-[a-z2-9]{6}$/);
    expect(isPlaceholderId(id)).toBe(true);
    expect(PLACEHOLDER_ALPHABET).not.toMatch(/[01ilo]/);
  });

  test("anything else isn't one", () => {
    expect(isPlaceholderId("c-0o1lab")).toBe(false);
    expect(isPlaceholderId("c-abcde")).toBe(false);
    expect(isPlaceholderId("kraftmuaythai")).toBe(false);
  });
});

describe("slugifyHandle", () => {
  test("folds Swedish and other accented letters", () => {
    expect(slugifyHandle("Åsa Lindqvist-Öberg")).toBe("asa-lindqvist-oberg");
    expect(slugifyHandle("Kraft Muay Thai")).toBe("kraft-muay-thai");
    expect(slugifyHandle("Søren & Æbelø Straße")).toBe("soren-aebelo-strasse");
  });

  test("cuts to 30 characters without a trailing hyphen", () => {
    const slug = slugifyHandle("The Very Long Studio Name For Pilates And Yoga");
    expect(slug.length).toBeLessThanOrEqual(30);
    expect(slug).toBe("the-very-long-studio-name-for");
    expect(slugifyHandle("!!!")).toBe("");
  });
});
