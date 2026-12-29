import { CDN_PURGE_APP } from "@isbabyoutyet/backend/src/cacheTags";
import { cdnPurgeToken } from "@workspace/cdn-purge";
import { expect, test, vi } from "vitest";

import { Route } from "./purge";

const handle: (opts: { request: Request }) => Promise<Response> =
  // @ts-expect-error — the handler reads only the request
  Route.options.server.handlers.POST;

const SECRET = "test-secret";

/** Vercel's runtime with a purge API (`purge`), or none, and the shared secret set. */
function vercelRuntime(
  purge: { dangerouslyDeleteByTag: () => Promise<void> } | null,
): AsyncDisposable {
  vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
  vi.stubEnv("WEB_BACKEND_SECRET", undefined);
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

function purgeRequest(token: string) {
  return new Request("https://example.com/api/cache/purge", {
    body: JSON.stringify({ tags: ["baby:123"] }),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    method: "POST",
  });
}

test("rejects callers without the deployment-derived bearer token", async () => {
  const dangerouslyDeleteByTag = vi.fn(async () => {});
  await using _runtime = vercelRuntime({ dangerouslyDeleteByTag });

  const response = await handle({ request: purgeRequest("wrong") });

  expect(response.status).toBe(401);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  expect(dangerouslyDeleteByTag).not.toHaveBeenCalled();
});

test("deletes matching Vercel cache tags in the foreground", async () => {
  const dangerouslyDeleteByTag = vi.fn(async () => {});
  await using _runtime = vercelRuntime({ dangerouslyDeleteByTag });

  const response = await handle({
    request: purgeRequest(await cdnPurgeToken({ app: CDN_PURGE_APP, secret: SECRET })),
  });

  expect(response.status).toBe(200);
  expect(dangerouslyDeleteByTag).toHaveBeenCalledWith(["baby:123"], {
    revalidationDeadlineSeconds: 0,
  });
});

test("says so where there is no CDN to purge, instead of claiming a purge", async () => {
  await using _runtime = vercelRuntime(null);

  const response = await handle({
    request: purgeRequest(await cdnPurgeToken({ app: CDN_PURGE_APP, secret: SECRET })),
  });

  expect(response.status).toBe(503);
});

test("takes only WEB_BACKEND_SECRET's token once that is set", async () => {
  const dangerouslyDeleteByTag = vi.fn(async () => {});
  await using _runtime = vercelRuntime({ dangerouslyDeleteByTag });
  vi.stubEnv("WEB_BACKEND_SECRET", "purge-secret");

  const statusWith = async (secret: string) => {
    const token = await cdnPurgeToken({ app: CDN_PURGE_APP, secret });
    return (await handle({ request: purgeRequest(token) })).status;
  };

  expect(await statusWith("purge-secret")).toBe(200);
  expect(await statusWith(SECRET)).toBe(401);
});
