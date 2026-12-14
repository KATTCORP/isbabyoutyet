import { expect, test } from "vitest";
import { SIGNED_IN_HOME, loginRedirectTarget } from "./safe-redirect";

test("returns to the page the guard sent the visitor away from", () => {
  expect(loginRedirectTarget("/admin")).toBe("/admin");
  expect(loginRedirectTarget("/admin/courses/new")).toBe("/admin/courses/new");
});

test("anything but a same-origin app path goes to the admin pages", () => {
  for (const redirect of [
    undefined,
    "",
    "admin",
    "//evil.example",
    String.raw`/\evil.example`,
    "https://evil.example/admin",
    "/auth/login",
  ]) {
    expect(loginRedirectTarget(redirect)).toBe(SIGNED_IN_HOME);
  }
});
