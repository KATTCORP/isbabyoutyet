import { expect, test } from "vitest";
import { readClientIp, signClientIp } from "./clientIp";

const SECRET = "shared-secret";

test("reads an address signed with the same secret", async () => {
  for (const ip of ["203.0.113.7", "2001:db8::7"]) {
    const header = await signClientIp({ ip, secret: SECRET });
    expect(await readClientIp({ header, secret: SECRET })).toBe(ip);
  }
});

test("refuses an address nobody signed, or that changed after it was signed", async () => {
  const signed = await signClientIp({ ip: "203.0.113.7", secret: SECRET });
  for (const header of [
    "",
    "203.0.113.7",
    "203.0.113.7 ",
    "203.0.113.7 abc",
    signed.replace("203.0.113.7", "203.0.113.8"),
    `${signed}00`,
    await signClientIp({ ip: "203.0.113.7", secret: "other" }),
  ]) {
    expect(await readClientIp({ header, secret: SECRET })).toBeNull();
  }
  expect(await readClientIp({ header: signed, secret: "" })).toBeNull();
});
