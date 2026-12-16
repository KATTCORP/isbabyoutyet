import { expect, test } from "vitest";

import { Route } from "@/routes/api/mcp";

// @ts-expect-error — the handler reads only the request
const handle: (opts: { request: Request }) => Promise<Response> = Route.options.server.handlers.ANY;

test("/api/mcp answers every method itself, and without a token never reaches the backend", async () => {
  const unauthorized = await handle({
    request: new Request("https://example.test/api/mcp", { body: "{}", method: "POST" }),
  });
  expect(unauthorized.status).toBe(401);
  expect(unauthorized.headers.get("Cache-Control")).toBe("no-store");

  const get = await handle({ request: new Request("https://example.test/api/mcp") });
  expect(get.status).toBe(405);
});
