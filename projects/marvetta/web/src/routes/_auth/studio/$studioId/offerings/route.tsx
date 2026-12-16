import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use } from "react";
import { z } from "zod";

import { OfferingsView } from "@/components/manage/offerings/offerings-view";
import type { OfferingsShow } from "@/components/manage/offerings/offerings-view";
import { minuteNow } from "@/lib/now";
import { contentSides } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

/** `?show=archived` lists the archive; anything else the current catalogue. */
const offeringsSearchSchema = z.object({
  show: z
    .string()
    .optional()
    .transform((value): OfferingsShow => (value === "archived" ? "archived" : "current")),
});

/**
 * The catalogue, and the layout its editors open over. The list stays
 * mounted under an editor, so closing one lands back where the coach was.
 */
export const Route = createFileRoute("/_auth/studio/$studioId/offerings")({
  validateSearch: offeringsSearchSchema,
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const now = minuteNow();
    const [handles] = await load(opts.context.queryClient, {
      list: swr(convexQuery(api.offerings.list), { now, studioId }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    });
    return { ...handles, now };
  },
  head: () => ({ meta: [{ title: m.offerings_meta_title() }] }),
  component: OfferingsPage,
});

function OfferingsPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const [listThenable] = useQuery(convexQuery(api.offerings.list), data.list);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const studio = use(settingsThenable).studio;

  return (
    <>
      <OfferingsView
        currency={studio.currency}
        now={data.now}
        rows={use(listThenable)}
        show={search.show}
        sides={contentSides(studio)}
        studioId={studio._id}
        timeZone={studio.timeZone}
      />
      <Outlet />
    </>
  );
}
