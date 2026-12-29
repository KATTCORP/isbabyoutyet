import { expect, test, vi } from "vitest";

import {
  babyCache,
  finishCaching,
  forOneDay,
  untilDeploy,
  withImmutableCache,
  withSharedCache,
} from "./cache";
import type { SharedCache } from "./cache";
import { takePersonalCacheKey } from "./personal-cache-key";
import { answerVisitor, renderForCache } from "./workers-cache";
import type { Answer } from "./workers-cache";

const SESSION = "__Secure-better-auth.session_token=alice";
const LANGUAGE = "PARAGLIDE_LOCALE=sv";

/** The app as `server.ts` runs it, with a page that shows who it was rendered for. */
function appWith(cache: SharedCache | null) {
  return vi.fn<Answer>(async (incoming) => {
    const { personal, request } = takePersonalCacheKey(incoming);
    const who = request.headers.get("Cookie") ?? request.headers.get("Authorization") ?? "nobody";
    const page = new Response(`for ${who} in ${request.headers.get("Accept-Language")}`);
    return finishCaching(cache === null ? page : withSharedCache(page, cache), {
      personal,
      request,
    });
  });
}

/**
 * Workers Cache in front of an entrypoint, as its docs describe it: it knows a
 * request by its path, query and `Vary`, looks up before the entrypoint runs, and
 * keeps whatever does not say `no-store` or `private`.
 */
function behindCache(entrypoint: Answer): Answer {
  const stored: Array<{ body: string; headers: Headers; request: Request; url: string }> = [];
  return async (request) => {
    const { pathname, search } = new URL(request.url);
    const url = pathname + search;
    const isRead = request.method === "GET" || request.method === "HEAD";
    const hit = stored.find((copy) => {
      const vary = (copy.headers.get("Vary") ?? "").split(",").map((name) => name.trim());
      return (
        copy.url === url &&
        vary.every(
          (name) => name === "" || copy.request.headers.get(name) === request.headers.get(name),
        )
      );
    });
    if (isRead && hit) {
      return new Response(hit.body, { headers: hit.headers });
    }
    const response = await entrypoint(request);
    const cacheControl =
      response.headers.get("Cloudflare-CDN-Cache-Control") ?? response.headers.get("Cache-Control");
    if (isRead && !/no-store|private/.test(cacheControl ?? "")) {
      const body = await response.clone().text();
      stored.push({ body, headers: response.headers, request, url });
    }
    return response;
  };
}

/** The Worker, and even its uncached entrypoint behind a cache if `misconfigured`. */
function workerWith(app: ReturnType<typeof appWith>, opts: { misconfigured: boolean }) {
  const cached = behindCache(async (request) => await renderForCache(request, app));
  const worker: Answer = async (request) => await answerVisitor(request, { cached, render: app });
  return opts.misconfigured ? behindCache(worker) : worker;
}

function read(headers: HeadersInit, path = "/baby/alba") {
  return new Request(`https://isbabyoutyet.com${path}`, { headers });
}

test.each([
  { cache: untilDeploy("language"), misconfigured: false, page: "a shared page" },
  { cache: null, misconfigured: false, page: "a private page" },
  { cache: untilDeploy("language"), misconfigured: true, page: "with both entrypoints cached" },
])("nobody gets a page rendered for someone else: $page", async (row) => {
  const worker = workerWith(appWith(row.cache), { misconfigured: row.misconfigured });
  const visitors: Array<[headers: HeadersInit, who: string]> = [
    [new Headers(), "nobody"],
    [{ Cookie: SESSION }, SESSION],
    [{ Cookie: "_ga=1" }, "nobody"],
    [{ Cookie: LANGUAGE }, LANGUAGE],
    [{ Authorization: "Bearer bob" }, "nobody"],
    [{ Cookie: "unknown-session=carol" }, "nobody"],
  ];

  for (const [headers, who] of [...visitors, ...visitors.toReversed()]) {
    const answer = await worker(read(headers));
    expect(await answer.text()).toBe(`for ${who} in null`);
  }
});

test("anonymous visitors share a copy per language, whatever other cookies they have", async () => {
  const app = appWith(untilDeploy("language"));
  const worker = workerWith(app, { misconfigured: false });

  await worker(read({ "Accept-Language": "sv" }));
  await worker(read({ "Accept-Language": "sv", Cookie: "_ga=1" }));
  expect(app).toHaveBeenCalledTimes(1);

  const spanish = await worker(read({ "Accept-Language": "es" }));
  expect(await spanish.text()).toBe("for nobody in es");
});

test.each(["GET", "HEAD"])("an anonymous %s goes through the cache", async (method) => {
  const render = vi.fn<Answer>(async () => new Response("rendered"));
  const request = new Request("https://isbabyoutyet.com/", { method });

  await answerVisitor(request, { cached: async () => new Response("cached"), render });

  expect(render).not.toHaveBeenCalled();
});

test("a write is never cached, and still knows who writes", async () => {
  const app = appWith(untilDeploy("everyone"));
  const cached = vi.fn(async () => new Response("cached"));

  const answer = await answerVisitor(
    new Request("https://isbabyoutyet.com/", { headers: { Cookie: "a=b" }, method: "POST" }),
    { cached, render: app },
  );

  expect(await answer.text()).toBe("for a=b in null");
  expect(cached).not.toHaveBeenCalled();
});

test("nothing that leaves the Worker may be cached at the edge", async () => {
  const baby = babyCache({ _id: "123", timeZone: "Europe/Stockholm" }, "everyone");
  const worker = workerWith(appWith(baby), { misconfigured: false });
  for (const cookie of ["", SESSION]) {
    const answer = await worker(read({ Cookie: cookie }));
    expect(answer.headers.get("Cloudflare-CDN-Cache-Control")).toBe("private, no-store");
    expect(answer.headers.get("Vercel-CDN-Cache-Control")).toBeNull();
    expect(answer.headers.get("Vercel-Cache-Tag")).toBeNull();
  }
});

test.each([
  {
    cache: babyCache({ _id: "123", timeZone: "Europe/Stockholm" }, "anonymous"),
    lifetime: /^public, s-maxage=\d+$/,
    page: "a baby's page",
    tag: "baby:123",
  },
  {
    cache: forOneDay("everyone"),
    lifetime: /^public, s-maxage=86400$/,
    page: "the sitemap",
    tag: null,
  },
  {
    cache: untilDeploy("language"),
    lifetime: /^public, max-age=86400, stale-while-revalidate=31536000$/,
    page: "the homepage",
    tag: null,
  },
])("$page keeps its lifetime and tag", async (row) => {
  const response = await renderForCache(read({}), appWith(row.cache));

  expect(response.headers.get("Cloudflare-CDN-Cache-Control")).toMatch(row.lifetime);
  expect(response.headers.get("Cache-Tag")).toBe(row.tag);
  expect(response.headers.get("Vary")).toMatch(/\bHost$/);
  expect(response.headers.get("Cache-Control")).toBe("public, max-age=0, must-revalidate");
});

test("browsers keep a share image too", async () => {
  const response = await renderForCache(read({}, "/og/baby/alba.png"), (request) =>
    finishCaching(withImmutableCache(new Response("png")), { personal: false, request }),
  );

  expect(response.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  expect(response.headers.get("Cloudflare-CDN-Cache-Control")).toBe("public, s-maxage=31536000");
});

test("an answer without a word about caching is not cached", async () => {
  const response = await renderForCache(read({}), async () => new Response("hello"));

  expect(response.headers.get("Cloudflare-CDN-Cache-Control")).toBe("private, no-store");
});
