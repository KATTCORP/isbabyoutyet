import { CDN_PURGE_APP } from "@strongbysofie/backend/src/cacheTags";
import { cdnPurgeToken } from "@workspace/cdn-purge";
import { expect, test, vi } from "vitest";

import { Route } from "@/routes/api/cache/purge";

const handle: (opts: { request: Request }) => Promise<Response> =
  // @ts-expect-error — the handler reads only the request
  Route.options.server.handlers.POST;

const SECRET = "purge-test-secret";

/** Vercel's runtime with a purge API (`purge`), or none, and the shared secret set. */
function vercelRuntime(
  purge: { dangerouslyDeleteByTag: () => Promise<void> } | null,
): AsyncDisposable {
  vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
  if (purge) {
    vi.stubGlobal(Symbol.for("@vercel/request-context"), { get: () => ({ purge }) });
  }
  return {
    async [Symbol.asyncDispose]() {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    },
  };
}

async function purgeRequest(token: string) {
  return new Request("https://sofie.test/api/cache/purge", {
    body: JSON.stringify({ tags: ["courses"] }),
    headers: { Authorization: `Bearer ${token}` },
    method: "POST",
  });
}

test("drops the tags from Vercel's CDN for the backend's token", async () => {
  const dangerouslyDeleteByTag = vi.fn(async () => {});
  await using _runtime = vercelRuntime({ dangerouslyDeleteByTag });

  const response = await handle({
    request: await purgeRequest(await cdnPurgeToken({ app: CDN_PURGE_APP, secret: SECRET })),
  });

  expect(response.status).toBe(200);
  expect(dangerouslyDeleteByTag).toHaveBeenCalledWith(["courses"], {
    revalidationDeadlineSeconds: 0,
  });
});

test("refuses another token, and says so where there is no CDN to purge", async () => {
  await using _runtime = vercelRuntime(null);

  const wrong = await handle({ request: await purgeRequest("x".repeat(64)) });
  const noCdn = await handle({
    request: await purgeRequest(await cdnPurgeToken({ app: CDN_PURGE_APP, secret: SECRET })),
  });

  expect(wrong.status).toBe(401);
  expect(noCdn.status).toBe(503);
});
