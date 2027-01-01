import { describe, expect, test } from "vitest";
import { hasSessionCookie, isPersonal } from "./personal-request";

function request(cookie: string | null) {
  return new Request("https://example.com/baby/alba-willis", {
    headers: cookie === null ? {} : { Cookie: cookie },
  });
}

describe("isPersonal", () => {
  test.each([
    "__Secure-better-auth.session_token=abc",
    "better-auth.session_token=abc",
    "theme=dark; better-auth.convex_jwt=abc",
    "PARAGLIDE_LOCALE=sv",
    "_ga=GA1.2.3; PARAGLIDE_LOCALE=sv",
  ])("counts a request with the cookie %s", (cookie) => {
    expect(isPersonal(request(cookie))).toBe(true);
  });

  test.each([null, "", "theme=dark; _ga=GA1.2.3"])(
    "leaves a request with the cookie %s anonymous",
    (cookie) => {
      expect(isPersonal(request(cookie))).toBe(false);
    },
  );
});

describe("hasSessionCookie", () => {
  test.each(["__Secure-better-auth.session_token=abc", "theme=dark; better-auth.convex_jwt=abc"])(
    "finds a session in %s",
    (cookie) => {
      expect(hasSessionCookie(cookie)).toBe(true);
    },
  );

  test.each([null, undefined, "", "PARAGLIDE_LOCALE=sv; _ga=GA1.2.3"])(
    "finds none in %s",
    (cookie) => {
      expect(hasSessionCookie(cookie)).toBe(false);
    },
  );
});
