import { siteUrl } from "@/lib/site";

/** Auth and signed-in pages stay out of search results. */
export function noIndexMeta() {
  return [{ content: "noindex, nofollow", name: "robots" }];
}

export function noIndexHeaders() {
  return { "X-Robots-Tag": "noindex, nofollow" } satisfies Record<string, string>;
}

/** A private page (a booking link): never indexed, never cached by anything shared. */
export function privatePageHeaders() {
  return { ...noIndexHeaders(), "Cache-Control": "private, no-store" } satisfies Record<
    string,
    string
  >;
}

/**
 * `robots.txt`: crawlers may fetch everything, so they can read the
 * `noindex` every page but `/` carries (`launch-gate.ts`), and the sitemap.
 *
 * @internal exported for tests
 */
export function robotsTxt(): string {
  return ["User-agent: *", "Allow: /", "", `Sitemap: ${siteUrl}/sitemap.xml`, ""].join("\n");
}

/** The response for `GET /robots.txt`. */
export function robotsResponse(): Response {
  return new Response(robotsTxt(), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
