import { CLIENT_IP_HEADER, readClientIp } from "@isbabyoutyet/backend/src/clientIp";
import { expect, test } from "vitest";

import { withClientIp, withoutWorkersDevIndexing } from "./workers";

test("names the visitor's address for Convex, signed, whatever the visitor sent", async () => {
  const request = new Request("https://isbabyoutyet.com/api/auth/sign-in/email", {
    body: "{}",
    headers: {
      "CF-Connecting-IP": "203.0.113.7",
      [CLIENT_IP_HEADER]: "198.51.100.1 00",
      Cookie: "a=b",
    },
    method: "POST",
  });

  const named = await withClientIp(request, "secret");

  const header = named.headers.get(CLIENT_IP_HEADER);
  expect(await readClientIp({ header, secret: "secret" })).toBe("203.0.113.7");
  expect(named.headers.get("Cookie")).toBe("a=b");
  expect(await named.text()).toBe("{}");
});

test("names no address without a secret or an address", async () => {
  const headers = new Headers({ "CF-Connecting-IP": "203.0.113.7" });
  const known = new Request("https://isbabyoutyet.com/", { headers });
  const unknown = new Request("https://isbabyoutyet.com/");

  expect(await withClientIp(known, undefined)).toBe(known);
  expect(await withClientIp(unknown, "secret")).toBe(unknown);
});

test.each([
  ["https://isbabyoutyet.account.workers.dev/", "noindex, nofollow"],
  ["https://pr-7-isbabyoutyet.account.workers.dev/baby/alba?a=b", "noindex, nofollow"],
  ["https://isbabyoutyet.com/", null],
  ["https://workers.dev.example.com/?from=a.workers.dev", null],
])("%s answers X-Robots-Tag: %s", (url, expected) => {
  const response = withoutWorkersDevIndexing(
    new Response("page", { headers: { Vary: "Cookie" }, status: 404 }),
    new Request(url),
  );

  expect(response.headers.get("X-Robots-Tag")).toBe(expected);
  expect(response.headers.get("Vary")).toBe("Cookie");
  expect(response.status).toBe(404);
});
