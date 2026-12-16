import { expect, test } from "vitest";
import {
  PersonalDataCryptoError,
  importPersonalDataKey,
  openPersonalData,
  personalDataKeyProblem,
  sealPersonalData,
} from "./personalDataCrypto";

/** Base64 of 32 bytes, each `byte`. */
function keyOf(byte: number) {
  return btoa(String.fromCodePoint(...new Uint8Array(32).fill(byte)));
}

const KEY = keyOf(7);
const OTHER_KEY = keyOf(8);
// From Skatteverket's published test numbers.
const PERSONAL_NUMBER = "189001019802";

/** The error `call` rejects with. */
async function rejection(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (rejected === null) {
    throw new TypeError("expected the call to reject");
  }
  return rejected;
}

test("what is sealed opens again with the same key", async () => {
  const key = await importPersonalDataKey(KEY);

  for (const plaintext of [PERSONAL_NUMBER, "", "Storgatan 1, 211 34 Malmö 💛"]) {
    const sealed = await sealPersonalData({ key, plaintext });

    expect(sealed).toMatch(/^v1\.[\w-]{16}\.[\w-]+$/);
    expect(sealed).not.toContain(PERSONAL_NUMBER);
    expect(await openPersonalData({ key, sealed })).toBe(plaintext);
  }
});

test("sealing the same value twice gives different text, and both open", async () => {
  const key = await importPersonalDataKey(KEY);

  const first = await sealPersonalData({ key, plaintext: PERSONAL_NUMBER });
  const second = await sealPersonalData({ key, plaintext: PERSONAL_NUMBER });

  expect(first).not.toBe(second);
  expect(first.split(".")[1]).not.toBe(second.split(".")[1]);
  expect(await openPersonalData({ key, sealed: first })).toBe(PERSONAL_NUMBER);
  expect(await openPersonalData({ key, sealed: second })).toBe(PERSONAL_NUMBER);
});

/** `sealed` with one character of the part at `index` swapped for another. */
function tamper(sealed: string, index: number) {
  const parts = sealed.split(".");
  const part = parts[index] ?? "";
  parts[index] = `${part.startsWith("A") ? "B" : "A"}${part.slice(1)}`;
  return parts.join(".");
}

test("a changed, cut or foreign value is refused, and so is another key", async () => {
  const key = await importPersonalDataKey(KEY);
  const sealed = await sealPersonalData({ key, plaintext: PERSONAL_NUMBER });
  const refused = [
    tamper(sealed, 1),
    tamper(sealed, 2),
    sealed.slice(0, -4),
    sealed.replace("v1.", "v2."),
    `${sealed}.extra`,
    "v1..",
    PERSONAL_NUMBER,
    "",
  ];

  for (const candidate of refused) {
    const error = await rejection(openPersonalData({ key, sealed: candidate }));
    expect(error).toBeInstanceOf(PersonalDataCryptoError);
  }
  const wrongKey = await rejection(
    openPersonalData({ key: await importPersonalDataKey(OTHER_KEY), sealed }),
  );
  expect(wrongKey).toBeInstanceOf(PersonalDataCryptoError);
});

test("no error repeats the value, the sealed text or the key", async () => {
  const key = await importPersonalDataKey(KEY);
  const sealed = await sealPersonalData({ key, plaintext: PERSONAL_NUMBER });
  const errors = [
    await rejection(openPersonalData({ key, sealed: tamper(sealed, 2) })),
    await rejection(openPersonalData({ key, sealed: PERSONAL_NUMBER })),
    await rejection(openPersonalData({ key: await importPersonalDataKey(OTHER_KEY), sealed })),
    await rejection(importPersonalDataKey("not-a-key-but-secret")),
  ];

  for (const error of errors) {
    const said = `${error.name} ${error.message} ${String(error.cause ?? "")} ${error.stack ?? ""}`;
    expect(said).not.toContain(PERSONAL_NUMBER);
    expect(said).not.toContain(sealed.split(".")[2]);
    expect(said).not.toContain(KEY);
    expect(said).not.toContain(OTHER_KEY);
    expect(said).not.toContain("not-a-key-but-secret");
  }
});

test("the key must be 32 bytes of base64", async () => {
  expect(personalDataKeyProblem(KEY)).toBeNull();
  // base64url without padding is the same key.
  expect(personalDataKeyProblem(KEY.replaceAll("=", ""))).toBeNull();
  expect(personalDataKeyProblem(undefined)).toBe("PERSONAL_DATA_KEY is not set");
  expect(personalDataKeyProblem("  ")).toBe("PERSONAL_DATA_KEY is not set");
  expect(personalDataKeyProblem(btoa("too short"))).toContain("32 bytes");
  expect(personalDataKeyProblem("not base64 at all!")).toContain("32 bytes");

  const error = await rejection(importPersonalDataKey(undefined));
  expect(error).toBeInstanceOf(PersonalDataCryptoError);
  expect(error.message).toBe("PERSONAL_DATA_KEY is not set");
});
