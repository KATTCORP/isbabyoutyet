import { expect, test } from "vitest";

import { withWorkersCache } from "./workers-cache";

const page = {
  headers: { "content-type": "text/html; charset=utf-8", vary: "Cookie" },
} satisfies ResponseInit;

test("a page is shared by Cloudflare per host, language and cookie, never kept by a browser", () => {
  const response = withWorkersCache(
    new Response("page", page),
    new Request("https://sous-vide.test/?unit=f"),
  );

  expect(response.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
  expect(response.headers.get("cloudflare-cdn-cache-control")).toContain("max-age=86400");
  expect(response.headers.get("vary")).toBe("Host, Accept-Language, Cookie");
});

test.each([
  { name: "a missing asset", request: new Request("https://a.test/assets/old.js"), status: 404 },
  { name: "an error", request: new Request("https://a.test/"), status: 500 },
  { name: "a redirect", request: new Request("https://a.test/?info=x"), status: 307 },
  { name: "a post", request: new Request("https://a.test/", { method: "POST" }), status: 200 },
])("$name is never stored", (row) => {
  const response = withWorkersCache(
    new Response("page", { ...page, status: row.status }),
    row.request,
  );

  expect(response.status).toBe(row.status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("cloudflare-cdn-cache-control")).toBeNull();
});
