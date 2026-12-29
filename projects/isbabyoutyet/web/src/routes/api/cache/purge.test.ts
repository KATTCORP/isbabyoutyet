import { CDN_PURGE_APP } from "@isbabyoutyet/backend/src/cacheTags";
import { cdnPurgeToken } from "@workspace/cdn-purge";
import { expect, test, vi } from "vitest";

import { Route } from "./purge";

const handle: (opts: { request: Request }) => Promise<Response> =
  // @ts-expect-error — the handler reads only the request
  Route.options.server.handlers.POST;

const SECRET = "test-secret";

function withSharedSecret(): AsyncDisposable {
  vi.stubEnv("WEB_BACKEND_SECRET", SECRET);
  return {
    async [Symbol.asyncDispose]() {
      vi.unstubAllEnvs();
    },
  };
}

function purgeRequest(token: string) {
  return new Request("https://example.com/api/cache/purge", {
    body: JSON.stringify({ tags: ["baby:123"] }),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    method: "POST",
  });
}

test("rejects callers without the token derived from the shared secret", async () => {
  await using _env = withSharedSecret();
  const otherToken = await cdnPurgeToken({ app: CDN_PURGE_APP, secret: "another secret" });

  for (const token of ["wrong", otherToken]) {
    const response = await handle({ request: purgeRequest(token) });

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  }
});

// `server.workers.test.ts` covers the purge itself: these tests run in Node.
test("says so where there is no cache to purge, instead of claiming a purge", async () => {
  await using _env = withSharedSecret();

  const response = await handle({
    request: purgeRequest(await cdnPurgeToken({ app: CDN_PURGE_APP, secret: SECRET })),
  });

  expect(response.status).toBe(503);
});
