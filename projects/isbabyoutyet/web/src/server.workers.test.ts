import { cache, exports } from "cloudflare:workers";
import { CLIENT_IP_HEADER, readClientIp } from "@isbabyoutyet/backend/src/clientIp";
import { expect, test, vi } from "vitest";

import { cdnTagDeleter } from "./lib/purge-cdn.workerd";
import app from "./server";
import worker, { AnonymousReads } from "./server.workers";

/**
 * Without a build there is no page to render, so this checks that the Worker
 * answers through every step, and who asks the cached entrypoint.
 */
test("only an anonymous read asks the cached entrypoint, and an error is never kept", async () => {
  // The runtime makes one itself.
  const cached = new AnonymousReads();
  exports.AnonymousReads = cached;
  using read = vi.spyOn(cached, "fetch");
  const url = "https://isbabyoutyet.test.workers.dev/";

  const anonymous = await worker.fetch(new Request(url));
  expect(read).toHaveBeenCalledTimes(1);
  const signedIn = await worker.fetch(
    new Request(url, { headers: { Cookie: "better-auth.session_token=alice" } }),
  );
  expect(read).toHaveBeenCalledTimes(1);

  for (const answer of [anonymous, signedIn]) {
    expect(answer.status).toBe(500);
    expect(answer.headers.get("Cache-Control")).toBe("private, no-store");
    expect(answer.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  }
});

test("a purge runs in the cached entrypoint, and fails when Cloudflare refuses it", async () => {
  exports.AnonymousReads = new AnonymousReads();
  using purge = vi.spyOn(cache, "purge");
  const deleteByTag = cdnTagDeleter();

  await deleteByTag(["baby:123"]);
  expect(purge).toHaveBeenCalledWith({ tags: ["baby:123"] });

  purge.mockResolvedValueOnce({
    errors: [{ code: 1134, message: "Unable to purge, rate limit reached." }],
    success: false,
  });
  await expect(deleteByTag(["baby:123"])).rejects.toThrow(
    "Cloudflare did not purge: 1134 Unable to purge, rate limit reached.",
  );
});

test("the app learns the visitor's address, signed with WEB_BACKEND_SECRET", async () => {
  vi.stubEnv("WEB_BACKEND_SECRET", "web-backend-secret");
  using _env = {
    [Symbol.dispose]: () => {
      vi.unstubAllEnvs();
    },
  } satisfies Disposable;
  using render = vi.spyOn(app, "fetch").mockImplementation(async () => new Response("ok"));

  await worker.fetch(
    new Request("https://isbabyoutyet.com/api/auth/sign-in/email", {
      headers: { "CF-Connecting-IP": "203.0.113.7" },
      method: "POST",
    }),
  );

  const header = render.mock.calls[0]?.[0].headers.get(CLIENT_IP_HEADER) ?? "";
  expect(await readClientIp({ header, secret: "web-backend-secret" })).toBe("203.0.113.7");
});
