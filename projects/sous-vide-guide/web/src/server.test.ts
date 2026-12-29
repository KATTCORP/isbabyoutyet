import { expect, test, vi } from "vitest";

import server from "./server";

/**
 * The server entry chains Paraglide, the cache headers, Sentry and the trace
 * stripping (`withoutSharedTraceMeta`). Without a build there is no page to
 * render, so this checks the chain answers and keeps an error off the CDN.
 */
test("on Workers the server entry answers through every step, and an error is never stored", async () => {
  const response = await server.fetch(new Request("https://sous-vide.test/"));

  expect(response.status).toBe(500);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

test("on Vercel an error is never shared either", async () => {
  vi.stubEnv("VERCEL", "1");
  using _restore: Disposable = { [Symbol.dispose]: () => vi.unstubAllEnvs() };
  const response = await server.fetch(
    new Request("https://sous-vide.test/?__locale=en", { headers: { "accept-language": "en" } }),
  );

  expect(response.status).toBe(500);
  expect(response.headers.get("vercel-cdn-cache-control")).toBeNull();
  expect(response.headers.get("vary")).toBe("Cookie");
});
