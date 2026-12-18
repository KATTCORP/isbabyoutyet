import { api } from "@strongbysofie/backend/convex/_generated/api";
import { isRedirect } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";

import type { ActivityFilter } from "@/components/admin/activity-view";
import type { AppQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import { Route as ApiKeysRedirect } from "@/routes/admin/api-keys";
import { Route, activitySearch } from "@/routes/admin/advanced/activity";
import { Route as AdvancedIndex } from "@/routes/admin/advanced/index";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — loaderDeps reads only the search
const loaderDeps: (opts: { search: Partial<SearchParams> }) => ActivityFilter =
  Route.options.loaderDeps;

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  deps: ActivityFilter;
}) => Promise<object> = Route.options.loader;

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<{ title: string }> } = Route.options.head;

/** The page's search params, as `validateSearch` gives them. */
type SearchParams = {
  readonly before: number;
  readonly machine: "booking" | "bookingEmail";
  readonly problems: boolean;
  readonly reference: string;
};

type Answer =
  | FunctionReturnType<typeof api.activity.diagrams>
  | FunctionReturnType<typeof api.activity.list>;

test("the address holds the filter: nothing set is everything, newest first", () => {
  expect(loaderDeps({ search: {} })).toStrictEqual({
    before: null,
    machine: null,
    problemsOnly: false,
    reference: null,
  });
  expect(
    loaderDeps({
      search: { before: 5, machine: "bookingEmail", problems: true, reference: "K7QXMP" },
    }),
  ).toStrictEqual({ before: 5, machine: "bookingEmail", problemsOnly: true, reference: "K7QXMP" });
});

test("the activity page loads the log and the booking's diagrams together", async () => {
  const queryFn = vi.fn<() => Promise<Answer>>(async () => null);
  await using client = stubQueryClientResource(queryFn);
  await expect(
    loader({
      context: { queryClient: client.queryClient },
      deps: { before: null, machine: null, problemsOnly: false, reference: "K7QXMP" },
    }),
  ).resolves.toMatchObject({ diagrams: expect.anything(), page: expect.anything() });
  expect(queryFn).toHaveBeenCalledTimes(2);
  expect(head().meta[0]?.title).toBe(`${m.admin_activity_title()} · ${m.app_name()}`);
});

test("the old API keys address and Avancerat itself lead to their tabs", () => {
  for (const [route, to] of [
    [ApiKeysRedirect, "/admin/advanced/api-keys"],
    [AdvancedIndex, "/admin/advanced/activity"],
  ] as const) {
    // @ts-expect-error — the redirect reads nothing from its options
    const beforeLoad: () => never = route.options.beforeLoad;
    const thrown = (() => {
      try {
        return beforeLoad();
      } catch (error) {
        return error;
      }
    })();
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({ options: { to } });
  }
});

test("a filter goes back into the address with only what is set", () => {
  expect(
    activitySearch({ before: null, machine: null, problemsOnly: false, reference: null }),
  ).toStrictEqual({
    before: undefined,
    machine: undefined,
    problems: undefined,
    reference: undefined,
  });
  expect(
    activitySearch({ before: 5, machine: "booking", problemsOnly: true, reference: "K7QXMP" }),
  ).toStrictEqual({ before: 5, machine: "booking", problems: true, reference: "K7QXMP" });
  // The search the address gives back is the same filter.
  expect(
    loaderDeps({ search: { before: 5, machine: "booking", problems: true, reference: "K7QXMP" } }),
  ).toStrictEqual({ before: 5, machine: "booking", problemsOnly: true, reference: "K7QXMP" });
});
