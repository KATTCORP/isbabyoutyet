/**
 * `cache.ts`'s rules on Cloudflare Workers, for `server.workers.ts`.
 *
 * Workers Cache sits in front of an entrypoint, and by default knows a request
 * by its URL alone. So there are two entrypoints. The first is not cached. It
 * renders personal requests itself ({@link answerVisitor}) and hands the others
 * to the second, which is cached and never learns who asks
 * ({@link renderForCache}).
 */
import { isShared } from "@/lib/cache";
import { takePersonalCacheKey } from "@/lib/personal-cache-key";

/** Answers a request: the app, or an entrypoint. */
export type Answer = (request: Request) => Promise<Response> | Response;

/** What an entrypoint's cache does with a response. Cloudflare takes it off the answer. */
const EDGE_CACHE_CONTROL = "Cloudflare-CDN-Cache-Control";
const PRIVATE = "private, no-store";

/** The uncached entrypoint: `cached` is the other one, `render` the app. */
export async function answerVisitor(request: Request, opts: { cached: Answer; render: Answer }) {
  const isRead = request.method === "GET" || request.method === "HEAD";
  const isPersonal = takePersonalCacheKey(request).personal;
  const response = await (isRead && !isPersonal ? opts.cached(request) : opts.render(request));
  const answer = new Response(response.body, response);
  // Should this entrypoint's cache ever be on, it must not keep an anonymous
  // page: a signed-in visitor would get it.
  answer.headers.set(EDGE_CACHE_CONTROL, PRIVATE);
  answer.headers.delete("Vercel-CDN-Cache-Control");
  answer.headers.delete("Vercel-Cache-Tag");
  return answer;
}

/** The cached entrypoint: what the app answers when nobody in particular asks. */
export async function renderForCache(request: Request, render: Answer) {
  const headers = new Headers(request.headers);
  headers.delete("Cookie");
  headers.delete("Authorization");
  const response = await render(new Request(request, { headers }));

  const cached = new Response(response.body, response);
  if (!isShared(response)) {
    // Said out loud: without a word, Cloudflare keeps a page for two hours.
    cached.headers.set(EDGE_CACHE_CONTROL, PRIVATE);
    return cached;
  }
  const lifetime = cached.headers.get("Vercel-CDN-Cache-Control") ?? PRIVATE;
  cached.headers.set(
    EDGE_CACHE_CONTROL,
    // With `s-maxage`, Cloudflare never serves an expired copy while it fetches a new one.
    lifetime.includes("stale-while-revalidate")
      ? lifetime.replace("s-maxage", "max-age")
      : lifetime,
  );
  const tags = cached.headers.get("Vercel-Cache-Tag");
  if (tags !== null) {
    cached.headers.set("Cache-Tag", tags);
  }
  // The Worker answers on more than one host, and the cache would not tell them apart.
  cached.headers.append("Vary", "Host");
  return cached;
}

/** What a purge of Workers Cache comes to. */
export type PurgeResult = {
  errors: Array<{ code: number; message: string }>;
  success: boolean;
};

/**
 * Cloudflare takes 5 purges a minute, 25 at once, and says so when it refuses
 * one instead of throwing. The purge route must fail then, or Convex would not
 * try again.
 */
export function assertPurged(result: PurgeResult) {
  if (!result.success) {
    const reasons = result.errors.map((error) => `${error.code} ${error.message}`);
    throw new Error(`Cloudflare did not purge: ${reasons.join("; ")}`);
  }
}
