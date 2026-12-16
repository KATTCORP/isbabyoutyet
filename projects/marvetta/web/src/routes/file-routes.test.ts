import { ConvexHttpClient } from "convex/browser";
import { expect, test, vi } from "vitest";

import { Route as RobotsRoute } from "@/routes/robots[.]txt";
import { Route as SitemapRoute } from "@/routes/sitemap[.]xml";

/** A file route's GET handler, called the way TanStack Start calls it. */
async function get(route: typeof RobotsRoute | typeof SitemapRoute): Promise<Response> {
  // SAFETY: both routes declare `handlers` as an object whose GET answers a Response
  // without reading its request context.
  const handlers = route.options.server?.handlers as { GET: () => Promise<Response> | Response };
  return await handlers.GET();
}

test("GET /robots.txt and /sitemap.xml answer with their files", async () => {
  const query = vi.spyOn(ConvexHttpClient.prototype, "query").mockResolvedValue(["kraftmuaythai"]);

  expect((await get(RobotsRoute)).headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
  expect(await (await get(SitemapRoute)).text()).toContain("/kraftmuaythai</loc>");
  query.mockRestore();
});
