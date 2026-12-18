import { dangerouslyDeleteByTag } from "@vercel/functions";
import { describe, expect, it, vi } from "vitest";

import {
  CdnPurgeError,
  canPurgeOnVercel,
  cdnPurgeBodySchema,
  cdnPurgeToken,
  handleCdnPurge,
  isLocalSiteUrl,
  sendCdnPurge,
} from "./cdnPurge";
import type { CdnPurgeHandlerOptions, CdnPurgeKey } from "./cdnPurge";

const KEY = { app: "sofie", secret: "shared-secret" } as const satisfies CdnPurgeKey;

const COURSES = JSON.stringify({ tags: ["courses"] });

/** A purge request with `body` as it is sent, and the token, if any. */
async function purgeRequest(opts: { body: string; token: string | null }) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (opts.token !== null) {
    headers.set("Authorization", `Bearer ${opts.token}`);
  }
  return new Request("https://sofie.test/api/cache/purge", {
    body: opts.body,
    headers,
    method: "POST",
  });
}

describe("cdnPurgeToken", () => {
  it("is the HMAC-SHA-256 of the app, keyed by the secret", async () => {
    // `printf 'sofie:cdn-purge:v2' | openssl dgst -sha256 -hmac shared-secret`
    expect(await cdnPurgeToken(KEY)).toBe(
      "8d6f9e0ab81c49f323252c3161de656f8f61259e77a74280d84622ef23455060",
    );
  });

  it("is the same for the same app and secret, and differs per app and per secret", async () => {
    const token = await cdnPurgeToken(KEY);

    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(await cdnPurgeToken(KEY)).toBe(token);
    expect(await cdnPurgeToken({ ...KEY, app: "other" })).not.toBe(token);
    expect(await cdnPurgeToken({ ...KEY, secret: "other" })).not.toBe(token);
  });
});

describe("cdnPurgeBodySchema", () => {
  it("takes 1 to 16 tags Vercel accepts", () => {
    expect(cdnPurgeBodySchema.parse({ tags: ["courses", "course:1"] })).toEqual({
      tags: ["courses", "course:1"],
    });
    for (const refused of [
      { tags: [] },
      { tags: Array.from({ length: 17 }, (_, i) => `t${i}`) },
      { tags: ["a,b"] },
      { tags: [""] },
      { tags: ["x".repeat(257)] },
      { tags: [1] },
      { tags: "courses" },
      null,
    ]) {
      expect(cdnPurgeBodySchema.safeParse(refused).success).toBe(false);
    }
  });
});

describe("isLocalSiteUrl", () => {
  it("is true for a developer's machine only", () => {
    expect(isLocalSiteUrl("http://localhost:3004")).toBe(true);
    expect(isLocalSiteUrl("http://127.0.0.1:3004")).toBe(true);
    expect(isLocalSiteUrl("https://strongbysofie.se")).toBe(false);
  });
});

describe("canPurgeOnVercel", () => {
  it("reads the request context @vercel/functions purges through", async () => {
    const deleted = vi.fn(async () => {});
    expect(canPurgeOnVercel()).toBe(false);

    await using _runtime = vercelRequestContext({
      get: () => ({ purge: { dangerouslyDeleteByTag: deleted } }),
    });
    expect(canPurgeOnVercel()).toBe(true);
    await dangerouslyDeleteByTag(["courses"]);
    expect(deleted).toHaveBeenCalledWith(["courses"], undefined);
  });

  it("is false in a request context without a purge API", async () => {
    await using _runtime = vercelRequestContext({ get: () => ({}) });

    expect(canPurgeOnVercel()).toBe(false);
  });
});

/** Vercel's runtime, as `@vercel/functions` finds it: a request context under a global symbol. */
function vercelRequestContext(context: { get: () => object }): AsyncDisposable {
  vi.stubGlobal(Symbol.for("@vercel/request-context"), context);
  return {
    async [Symbol.asyncDispose]() {
      vi.unstubAllGlobals();
    },
  };
}

describe("handleCdnPurge", () => {
  function options(overrides: Partial<CdnPurgeHandlerOptions> = {}): CdnPurgeHandlerOptions {
    return {
      app: KEY.app,
      deleteByTag: vi.fn<(tags: Array<string>) => Promise<void>>(async () => {}),
      secret: KEY.secret,
      ...overrides,
    };
  }

  it("drops the tags for the right token, privately", async () => {
    const deleteByTag = vi.fn<(tags: Array<string>) => Promise<void>>(async () => {});
    const response = await handleCdnPurge(
      await purgeRequest({ body: COURSES, token: await cdnPurgeToken(KEY) }),
      options({ deleteByTag }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ purged: ["courses"] });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(deleteByTag).toHaveBeenCalledWith(["courses"]);
  });

  it("refuses a missing or wrong token without purging", async () => {
    const deleteByTag = vi.fn<(tags: Array<string>) => Promise<void>>(async () => {});
    const otherApp = await cdnPurgeToken({ ...KEY, app: "other" });

    for (const token of [null, "short", otherApp]) {
      const response = await handleCdnPurge(
        await purgeRequest({ body: COURSES, token }),
        options({ deleteByTag }),
      );
      expect(response.status).toBe(401);
    }
    expect(deleteByTag).not.toHaveBeenCalled();
  });

  it("refuses a body that isn't a list of tags", async () => {
    const token = await cdnPurgeToken(KEY);

    for (const body of ["not json", JSON.stringify({ tags: [] })]) {
      const response = await handleCdnPurge(await purgeRequest({ body, token }), options());
      expect(response.status).toBe(400);
    }
  });

  it("answers 503 without a secret or a purge API", async () => {
    const token = await cdnPurgeToken(KEY);
    const body = COURSES;

    const noSecret = await handleCdnPurge(
      await purgeRequest({ body, token }),
      options({ secret: undefined }),
    );
    const noApi = await handleCdnPurge(
      await purgeRequest({ body, token }),
      options({ deleteByTag: null }),
    );

    expect(noSecret.status).toBe(503);
    expect(noApi.status).toBe(503);
  });
});

describe("sendCdnPurge", () => {
  it("posts the tags to the web app with the derived token", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ purged: ["courses"] }));

    await sendCdnPurge({ ...KEY, siteUrl: "https://sofie.test", tags: ["courses"] }, fetcher);

    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://sofie.test/api/cache/purge");
    expect(init?.method).toBe("POST");
    expect(init?.redirect).toBe("error");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.body).toBe(JSON.stringify({ tags: ["courses"] }));
    expect(new Headers(init?.headers).get("authorization")).toBe(
      `Bearer ${await cdnPurgeToken(KEY)}`,
    );
  });

  it("round-trips through handleCdnPurge", async () => {
    const deleteByTag = vi.fn<(tags: Array<string>) => Promise<void>>(async () => {});
    const fetcher = vi.fn<typeof fetch>(async (input, init) =>
      handleCdnPurge(new Request(input, init), { ...KEY, deleteByTag }),
    );

    await sendCdnPurge({ ...KEY, siteUrl: "https://sofie.test", tags: ["courses"] }, fetcher);

    expect(deleteByTag).toHaveBeenCalledWith(["courses"]);
  });

  it("gives up on a web app that doesn't answer within ten seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await using _clock = {
      [Symbol.asyncDispose]: async () => void vi.useRealTimers(),
    } satisfies AsyncDisposable;
    const fetcher = vi.fn<typeof fetch>(
      async (_input, init) =>
        await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );

    const sent = sendCdnPurge(
      { ...KEY, siteUrl: "https://sofie.test", tags: ["courses"] },
      fetcher,
    );
    const tenSeconds = async () => {
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(10_000);
    };

    await Promise.all([
      expect(sent).rejects.toThrow(
        new CdnPurgeError("No answer from https://sofie.test in ten seconds"),
      ),
      tenSeconds(),
    ]);
  });

  it("leaves no timer running once answered", async () => {
    vi.useFakeTimers();
    await using _clock = {
      [Symbol.asyncDispose]: async () => void vi.useRealTimers(),
    } satisfies AsyncDisposable;
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ purged: ["courses"] }));

    await sendCdnPurge({ ...KEY, siteUrl: "https://sofie.test", tags: ["courses"] }, fetcher);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("throws with the status when the web app's answer can't be read", async () => {
    const broken = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error("connection reset"));
      },
    });
    const fetcher = vi.fn<typeof fetch>(async () => new Response(broken, { status: 502 }));

    await expect(
      sendCdnPurge({ ...KEY, siteUrl: "https://sofie.test", tags: ["courses"] }, fetcher),
    ).rejects.toThrow(new CdnPurgeError("Purging courses at https://sofie.test answered 502: "));
  });

  it("throws with the status and answer when the web app doesn't purge", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response("nope", { status: 503 }));

    await expect(
      sendCdnPurge({ ...KEY, siteUrl: "https://sofie.test", tags: ["courses"] }, fetcher),
    ).rejects.toThrow(
      new CdnPurgeError("Purging courses at https://sofie.test answered 503: nope"),
    );
  });
});
