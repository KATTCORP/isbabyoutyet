import { isNotFound } from "@tanstack/react-router";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { Route } from "@/routes/book/$slug";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  params: { slug: string };
}) => Promise<object> = Route.options.loader;

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<object> } = Route.options.head;

/** What the stub query client asks for each Convex read. */
type QueryRunner = Parameters<typeof stubQueryClientResource>[0];

test("a course's booking page loads it by slug", async () => {
  const queryFn = vi.fn<QueryRunner>(async () => PLACEHOLDER_COURSES[0] ?? null);
  await using client = stubQueryClientResource(queryFn);

  await expect(
    loader({
      context: { queryClient: client.queryClient },
      params: { slug: "mammatraning-var-2027" },
    }),
  ).resolves.toMatchObject({ course: expect.anything() });
  expect(queryFn.mock.calls[0]?.[1]).toStrictEqual({ slug: "mammatraning-var-2027" });
});

test("a draft, deleted or unknown course is not found, from the loader", async () => {
  await using client = stubQueryClientResource(async () => null);

  await expect(
    loader({ context: { queryClient: client.queryClient }, params: { slug: "utkast" } }),
  ).rejects.toSatisfy((error) => isNotFound(error));
});

test("the booking page asks search engines to leave it out", () => {
  expect(head().meta).toContainEqual({ content: "noindex, nofollow", name: "robots" });
});
