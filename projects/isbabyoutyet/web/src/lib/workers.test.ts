import { expect, test } from "vitest";

import { withClientIp, withoutWorkersDevIndexing } from "./workers";

test.each([
  // Cloudflare adds the visitor's address to what the visitor sent.
  ["198.51.100.1, 203.0.113.7", "203.0.113.7"],
  ["198.51.100.1", "203.0.113.7"],
  [null, "203.0.113.7"],
  ["198.51.100.1", null],
])("X-Forwarded-For %s becomes the visitor's address, %s", (forwarded, clientIp) => {
  const headers = new Headers({ Cookie: "a=b" });
  if (forwarded !== null) {
    headers.set("X-Forwarded-For", forwarded);
  }
  if (clientIp !== null) {
    headers.set("CF-Connecting-IP", clientIp);
  }

  const request = withClientIp(new Request("https://isbabyoutyet.com/api/auth/ok", { headers }));

  expect(request.headers.get("X-Forwarded-For")).toBe(clientIp);
  expect(request.headers.get("Cookie")).toBe("a=b");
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
