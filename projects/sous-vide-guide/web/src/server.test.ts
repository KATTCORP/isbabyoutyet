import { expect, test } from "vitest";

import server from "./server";

/**
 * The server entry chains Paraglide, the cache headers, Sentry, the trace
 * stripping (`withoutSharedTraceMeta`) and the `workers.dev` header. Without a
 * build there is no page to render, so this checks the chain answers and
 * keeps an error out of the cache.
 */
test("the server entry answers through every step, and an error is never stored", async () => {
  const response = await server.fetch(new Request("https://sous-vide-guide.test.workers.dev/"));

  expect(response.status).toBe(500);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
});
