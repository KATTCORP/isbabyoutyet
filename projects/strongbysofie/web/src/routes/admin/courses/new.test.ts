import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { getFunctionName } from "convex/server";
import type { AnyQueryReference } from "@workspace/convex-query";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import { Route } from "@/routes/admin/courses/new";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<{ title: string }> } = Route.options.head;

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  deps: { copy: string };
}) => Promise<object> = Route.options.loader;

type Answer =
  | FunctionReturnType<typeof api.courses.get>
  | FunctionReturnType<typeof api.courses.newCourseVenue>
  | FunctionReturnType<typeof api.settings.getSeller>;

test("the new course page loads the course to copy, the venue a new course starts at and the seller's VAT", async () => {
  const queryFn = vi.fn<(query: AnyQueryReference) => Promise<Answer>>(async () => null);
  await using client = stubQueryClientResource(queryFn);

  await expect(
    loader({ context: { queryClient: client.queryClient }, deps: { copy: "" } }),
  ).resolves.toMatchObject({
    copied: expect.anything(),
    seller: expect.anything(),
    venue: expect.anything(),
  });
  expect(queryFn.mock.calls.map(([query]) => getFunctionName(query)).toSorted()).toEqual([
    getFunctionName(api.courses.get),
    getFunctionName(api.courses.newCourseVenue),
    getFunctionName(api.settings.getSeller),
  ]);
});

test("the new course page is titled as its section", () => {
  expect(head().meta[0]?.title).toBe(`${m.admin_new_course()} · ${m.app_name()}`);
});
