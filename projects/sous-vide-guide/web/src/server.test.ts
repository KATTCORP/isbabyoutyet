import { expect, test } from "vitest";

import server from "./server";

/**
 * The server entry chains the locale cache key, Paraglide, the CDN headers,
 * Sentry and the trace stripping (`withoutSharedTraceMeta`). Without a
 * build there is no page to render, so this checks the chain answers and
 * keeps an error off the CDN.
 */
test("the server entry answers through every step, and an error is never shared", async () => {
  const response = await server.fetch(
    new Request("https://sous-vide.test/?__locale=en", { headers: { "accept-language": "en" } }),
  );

  expect(response.status).toBe(500);
  expect(response.headers.get("vercel-cdn-cache-control")).toBeNull();
  expect(response.headers.get("vary")).toBe("Cookie");
});
