import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { use } from "react";
import { z } from "zod";

import { ActivityView } from "@/components/admin/activity-view";
import type { ActivityFilter } from "@/components/admin/activity-view";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

/** No booking has this reference, so `activity.diagrams` answers `null`: no diagrams. */
const NO_REFERENCE = "";

export const Route = createFileRoute("/admin/advanced/activity")({
  // The filter lives in the address, so a booking's history can be linked to.
  validateSearch: z.object({
    before: z.number().optional(),
    machine: z.enum(["booking", "adminNotice", "bookingEmail"]).optional(),
    problems: z.boolean().optional(),
    reference: z.string().optional(),
  }),
  loaderDeps: (opts) => ({
    before: opts.search.before ?? null,
    machine: opts.search.machine ?? null,
    problemsOnly: opts.search.problems === true,
    reference: opts.search.reference ?? null,
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      diagrams: swr(convexQuery(api.activity.diagrams), {
        reference: opts.deps.reference ?? NO_REFERENCE,
      }),
      page: swr(convexQuery(api.activity.list), opts.deps),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_activity_title()} · ${m.app_name()}` }] }),
  component: ActivityPage,
});

/** The page's search params (`validateSearch`), each left out when not set. */
type ActivitySearch = {
  readonly before: number | undefined;
  readonly machine: "adminNotice" | "booking" | "bookingEmail" | undefined;
  readonly problems: true | undefined;
  readonly reference: string | undefined;
};

/**
 * The address for a filter: only what is set, so "everything, newest first"
 * is the bare `/admin/advanced/activity`. Exported as a test seam (the page's
 * only caller is its own `onFilter`).
 *
 * @internal
 */
export function activitySearch(filter: ActivityFilter): ActivitySearch {
  return {
    before: filter.before ?? undefined,
    machine: filter.machine ?? undefined,
    problems: filter.problemsOnly || undefined,
    reference: filter.reference ?? undefined,
  };
}

function ActivityPage() {
  const locale = useLocale();
  const filter: ActivityFilter = Route.useLoaderDeps();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const [pageThenable] = useQuery(convexQuery(api.activity.list), loaded.page);
  const [diagramsThenable] = useQuery(convexQuery(api.activity.diagrams), loaded.diagrams);

  return (
    <ActivityView
      diagrams={use(diagramsThenable)}
      filter={filter}
      locale={locale}
      onFilter={(next) => {
        void navigate({ search: activitySearch(next) });
      }}
      // `null` only for non-admins, whom the layout never shows this page.
      page={use(pageThenable) ?? { nextBefore: null, rows: [] }}
    />
  );
}
