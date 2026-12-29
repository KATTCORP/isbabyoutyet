/**
 * Keeps search engines off the `workers.dev` copies of the site (production
 * and previews), which would compete with the real address as duplicates.
 */
export function withoutWorkersDevIndexing(response: Response, request: Request) {
  if (!new URL(request.url).hostname.endsWith(".workers.dev")) {
    return response;
  }
  const hidden = new Response(response.body, response);
  hidden.headers.set("X-Robots-Tag", "noindex");
  return hidden;
}
