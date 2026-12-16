import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { robotsTxt, sitemapXml } from "@/lib/robots";
import { Route } from "@/routes/booking/$token";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  params: { token: string };
}) => Promise<object> = Route.options.loader;

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<object> } = Route.options.head;

// @ts-expect-error — the headers read nothing from their match
const headers: () => Record<string, string> = Route.options.headers;

/** What the stub query client asks for each Convex read. */
type QueryRunner = Parameters<typeof stubQueryClientResource>[0];

test("the page reads the booking by the token in its address, and a token that is nobody's still loads", async () => {
  const queryFn = vi.fn<QueryRunner>(async () => null);
  await using client = stubQueryClientResource(queryFn);

  await expect(
    loader({ context: { queryClient: client.queryClient }, params: { token: "abc" } }),
  ).resolves.toMatchObject({ booking: expect.anything() });
  expect(queryFn.mock.calls[0]?.[1]).toStrictEqual({ token: "abc" });
});

test("the page is nobody else's to keep: not cached, not indexed, not sent on as a referrer", () => {
  expect(headers()).toMatchObject({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
  });
  expect(head().meta).toContainEqual({ content: "noindex, nofollow", name: "robots" });
  expect(head().meta).toContainEqual({ content: "no-referrer", name: "referrer" });
  expect(robotsTxt("https://strongbysofie.se")).not.toContain("booking");
  expect(sitemapXml("https://strongbysofie.se")).not.toContain("booking");
});
