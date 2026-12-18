import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import { Route } from "@/routes/admin/advanced/api-keys";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<{ title: string }> } = Route.options.head;

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: { context: { queryClient: AppQueryClient } }) => Promise<object> =
  Route.options.loader;

type Answer =
  | FunctionReturnType<typeof api.mcpTokens.list>
  | FunctionReturnType<typeof api.mcpTokens.recentCalls>;

test("the API keys page loads the keys and the latest calls together, and when it was loaded", async () => {
  const queryFn = vi.fn<() => Promise<Answer>>(async () => []);
  await using client = stubQueryClientResource(queryFn);

  await expect(loader({ context: { queryClient: client.queryClient } })).resolves.toMatchObject({
    calls: expect.anything(),
    keys: expect.anything(),
    now: expect.any(Number),
  });
  expect(queryFn).toHaveBeenCalledTimes(2);
});

test("the API keys page is titled as its section", () => {
  expect(head().meta[0]?.title).toBe(`${m.admin_api_title()} · ${m.app_name()}`);
});
