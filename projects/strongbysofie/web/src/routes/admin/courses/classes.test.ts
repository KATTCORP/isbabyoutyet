import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import { Route } from "@/routes/admin/courses/$courseId_.classes";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<{ title: string }> } = Route.options.head;

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  params: { courseId: string };
}) => Promise<object> = Route.options.loader;

type ClassesAnswer = FunctionReturnType<typeof api.classCancellations.listForCourse>;

test("the class list loads the course and its classes side by side, with the time in Stockholm", async () => {
  const queryFn = vi.fn<() => Promise<ClassesAnswer>>(async () => null);
  await using client = stubQueryClientResource(queryFn);

  await expect(
    loader({ context: { queryClient: client.queryClient }, params: { courseId: "course-1" } }),
  ).resolves.toMatchObject({
    classes: expect.anything(),
    course: expect.anything(),
    loadedAt: expect.any(Number),
    now: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  });
  expect(queryFn).toHaveBeenCalledTimes(2);
});

test("the class list is titled as its page", () => {
  expect(head().meta[0]?.title).toBe(`${m.admin_classes_page_title()} · ${m.app_name()}`);
});
