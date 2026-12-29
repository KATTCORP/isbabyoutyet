import { noIndexHeaders } from "@/lib/robots";

/**
 * Makes `X-Forwarded-For` the visitor's address and nothing else, as Vercel
 * does. Cloudflare only adds the address to what the visitor sent.
 */
export function withClientIp(request: Request) {
  const headers = new Headers(request.headers);
  headers.delete("X-Forwarded-For");
  const clientIp = headers.get("CF-Connecting-IP");
  if (clientIp !== null) {
    headers.set("X-Forwarded-For", clientIp);
  }
  return new Request(request, { headers });
}

/**
 * Keeps search engines off the `workers.dev` copies of the site (production
 * and previews), which would compete with the real address as duplicates.
 */
export function withoutWorkersDevIndexing(response: Response, request: Request) {
  if (!new URL(request.url).hostname.endsWith(".workers.dev")) {
    return response;
  }
  const hidden = new Response(response.body, response);
  for (const [name, value] of Object.entries(noIndexHeaders())) {
    hidden.headers.set(name, value);
  }
  return hidden;
}
