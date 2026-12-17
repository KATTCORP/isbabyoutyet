import { expect, it } from "vitest";

import { hostRedirectRoutes } from "@/lib/host-redirects";

const routes = hostRedirectRoutes({
  hosts: ["old.example.test", "www.example.test"],
  target: "https://example.test",
});

/** What Vercel does with a request, given these routes: the redirect target, or `null` to serve it. */
function redirectFor(url: string) {
  const request = new URL(url);
  for (const route of routes) {
    const hostMatches = route.has.every((has) => new RegExp(`^${has.value}$`).test(request.host));
    const path = new RegExp(route.src).exec(request.pathname);
    if (hostMatches && path) {
      return route.headers.Location.replace("$1", path[1] ?? "");
    }
  }
  return null;
}

it("sends every path on an old host to the same path on the site's own address", () => {
  expect(redirectFor("https://old.example.test/")).toBe("https://example.test/");
  expect(redirectFor("https://old.example.test/auth/signup")).toBe(
    "https://example.test/auth/signup",
  );
  expect(redirectFor("https://www.example.test/book/mammatraning-var-2027")).toBe(
    "https://example.test/book/mammatraning-var-2027",
  );
});

it("never redirects the site's own address, or a look-alike host", () => {
  expect(redirectFor("https://example.test/auth/signup")).toBeNull();
  expect(redirectFor("https://oldxexample.test/")).toBeNull();
  expect(redirectFor("https://old.example.test.evil.test/")).toBeNull();
});

it("redirects permanently", () => {
  expect(routes.map((route) => route.status)).toEqual([308, 308]);
});
