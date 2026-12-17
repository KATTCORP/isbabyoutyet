import { expect, test } from "vitest";

import { Route } from "@/routes/api/logs/convex";

// @ts-expect-error — the handler reads only the request
const handle: (opts: { request: Request }) => Promise<Response> = Route.options.server.handlers.ANY;

test("/api/logs/convex refuses what Convex didn't sign, and answers only POST", async () => {
  const body = JSON.stringify([{ message: "hi", topic: "verification" }]);
  // Signed or not, a request is refused: unsigned (401) or before the secret is set (503).
  const unsigned = await handle({
    request: new Request("https://example.test/api/logs/convex", { body, method: "POST" }),
  });
  expect([401, 503]).toContain(unsigned.status);
  expect(unsigned.headers.get("Cache-Control")).toBe("no-store");

  const get = await handle({ request: new Request("https://example.test/api/logs/convex") });
  expect(get.status).toBe(405);
});
