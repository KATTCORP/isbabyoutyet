import { studioLocale } from "@marvetta/backend/src/i18n";
import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { toLocalDate } from "@marvetta/backend/src/zonedTime";
import { use } from "react";

import { StudioHomeView } from "@/components/site/home-view";
import { localizedIn } from "@/lib/format";
import { minuteNow } from "@/lib/now";
import { useStudioSite } from "@/lib/studio-page";
import { studioDescription, studioHead, studioJsonLd } from "@/lib/studio-seo";
import type { StudioHeadInput } from "@/lib/studio-seo";
import { upcomingSessions } from "@/lib/studio-site";
import { useViewerTimeZone } from "@/lib/use-viewer-time-zone";
import { m } from "@/paraglide/messages";

/** How many upcoming sessions the home page shows as cards. */
const UPCOMING_CARDS = 6;

/** A studio's home page, with the next two weeks loaded beside the page itself. */
export const Route = createFileRoute("/$handle/")({
  loader: async (opts) => {
    const slug = opts.params.handle;
    const now = minuteNow();
    const [handles, data] = await load(opts.context.queryClient, {
      page: swr(convexQuery(api.publicStudio.page), { slug }),
      schedule: swr(convexQuery(api.publicStudio.schedule), { now, slug, weeks: 2 }),
    });
    const page = data.page;
    // The layout turns these away (404, redirect) before anything renders.
    if (page?.kind !== "studio" || !data.schedule) {
      return { head: null, now, schedule: handles.schedule };
    }
    const locale = studioLocale({ studio: page.studio, wanted: opts.context.localeChoice() });
    const studio = page.studio;
    const tagline = localizedIn(studio.tagline, locale);
    const head: StudioHeadInput = {
      description: studioDescription({ locale, studio }),
      path: "",
      studio,
      title: tagline
        ? m.site_meta_title({ studio: studio.name, tagline }, { locale })
        : studio.name,
    };
    return {
      head: {
        ...head,
        jsonLd: studioJsonLd({
          locale,
          sessions: upcomingSessions({ count: 10, days: data.schedule.days }),
          studio,
        }),
        locale,
      },
      now,
      schedule: handles.schedule,
    };
  },
  head: (ctx) => (ctx.loaderData?.head ? studioHead(ctx.loaderData.head) : {}),
  component: StudioHomePage,
});

function StudioHomePage() {
  const data = Route.useLoaderData();
  const site = useStudioSite();
  const [scheduleThenable] = useQuery(convexQuery(api.publicStudio.schedule), data.schedule);
  const schedule = use(scheduleThenable);
  const viewerTimeZone = useViewerTimeZone();
  const studio = site.page.studio;

  return (
    <StudioHomeView
      locale={site.locale}
      offerings={site.page.offerings}
      page={site.page.page}
      studio={studio}
      today={toLocalDate(data.now, studio.timeZone)}
      upcoming={upcomingSessions({ count: UPCOMING_CARDS, days: schedule?.days ?? [] })}
      viewerTimeZone={viewerTimeZone}
    />
  );
}
