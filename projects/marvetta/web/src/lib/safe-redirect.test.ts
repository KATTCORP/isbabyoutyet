import { expect, test } from "vitest";
import { SIGNED_IN_HOME, loginRedirectTarget } from "./safe-redirect";

test("returns to the page the guard sent the coach away from", () => {
  expect(loginRedirectTarget("/studio")).toBe("/studio");
  expect(loginRedirectTarget("/studio/settings?tab=1")).toBe("/studio/settings?tab=1");
});

test("anything but a same-origin app path goes to the studio", () => {
  for (const redirect of [
    undefined,
    "",
    "studio",
    "//evil.example",
    String.raw`/\evil.example`,
    "https://evil.example/studio",
    "/auth/login",
  ]) {
    expect(loginRedirectTarget(redirect)).toBe(SIGNED_IN_HOME);
  }
});
