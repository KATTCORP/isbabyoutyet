import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import { Route } from "@/routes/admin/settings";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<{ title: string }> } = Route.options.head;

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: { context: { queryClient: AppQueryClient } }) => Promise<object> =
  Route.options.loader;

type SellerAnswer = FunctionReturnType<typeof api.settings.getSeller>;

test("the settings page loads the seller details, the receipt series, the calendar's token and the notification setting side by side", async () => {
  const answer: SellerAnswer = { seller: null };
  const queryFn = vi.fn<() => Promise<SellerAnswer>>(async () => answer);
  await using client = stubQueryClientResource(queryFn);

  await expect(loader({ context: { queryClient: client.queryClient } })).resolves.toMatchObject({
    calendar: expect.anything(),
    notifications: expect.anything(),
    receiptSeries: expect.anything(),
    seller: expect.anything(),
  });
  expect(queryFn).toHaveBeenCalledTimes(4);
});

test("the settings page is titled as its section", () => {
  expect(head().meta[0]?.title).toBe(`${m.admin_settings_title()} · ${m.app_name()}`);
});
