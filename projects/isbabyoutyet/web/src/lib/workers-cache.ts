/**
 * `cache.ts`'s rules, for `server.workers.ts`.
 *
 * Workers Cache sits in front of an entrypoint, and by default knows a request
 * by its URL alone. So there are two entrypoints. The first is not cached. It
 * renders personal requests itself ({@link answerVisitor}) and hands the others
 * to the second, which is cached and never learns who asks
 * ({@link renderForCache}).
 */
import { CACHE_TAG, EDGE_CACHE_CONTROL, isShared, PRIVATE } from "@/lib/cache";
import { isPersonal } from "@/lib/personal-request";

/** Answers a request: the app, or an entrypoint. */
export type Answer = (request: Request) => Promise<Response> | Response;

/** The uncached entrypoint: `cached` is the other one, `render` the app. */
export async function answerVisitor(request: Request, opts: { cached: Answer; render: Answer }) {
  const isRead = request.method === "GET" || request.method === "HEAD";
  const response = await (isRead && !isPersonal(request)
    ? opts.cached(request)
    : opts.render(request));
  const answer = new Response(response.body, response);
  // Should this entrypoint's cache ever be on, it must not keep an anonymous
  // page: a signed-in visitor would get it.
  answer.headers.set(EDGE_CACHE_CONTROL, PRIVATE);
  answer.headers.delete(CACHE_TAG);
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
  // The Worker answers on more than one host, and the cache would not tell them apart.
  cached.headers.append("Vary", "Host");
  return cached;
}
