import { CLIENT_IP_HEADER, signClientIp } from "@isbabyoutyet/backend/src/clientIp";

import { noIndexHeaders } from "@/lib/robots";

/**
 * Tells Convex the visitor's address (`clientIp.ts` in the backend).
 * `CF-Connecting-IP` is Cloudflare's own word: it refuses a request that
 * brings one.
 */
export async function withClientIp(request: Request, secret: string | undefined) {
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip === null) {
    return request;
  }
  if (!secret) {
    // oxlint-disable-next-line no-console -- for whoever runs the site, in the Worker's log
    console.error(
      "client_ip.no_secret: this Worker has no WEB_BACKEND_SECRET (or BETTER_AUTH_SECRET) to sign visitors' addresses with, so all visitors share one login limit.",
    );
    return request;
  }
  const headers = new Headers(request.headers);
  headers.set(CLIENT_IP_HEADER, await signClientIp({ ip, secret }));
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
