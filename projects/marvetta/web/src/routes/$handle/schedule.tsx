import { studioLocale } from "@marvetta/backend/src/i18n";
import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { toLocalDate } from "@marvetta/backend/src/zonedTime";
import { use } from "react";
import { z } from "zod";

import { PublicScheduleView } from "@/components/site/schedule-view";
import { minuteNow } from "@/lib/now";
import { lenient } from "@/lib/search-params";
import { useStudioSite } from "@/lib/studio-page";
import { studioHead } from "@/lib/studio-seo";
import { SCHEDULE_WEEKS, clampWeek, scheduleWeekStart, weekDays } from "@/lib/studio-site";
import { useViewerTimeZone } from "@/lib/use-viewer-time-zone";
import { m } from "@/paraglide/messages";

/** `?week=` is how many weeks after this one (0–5); anything else is this week. */
const searchSchema = z.object({
  week: lenient(z.coerce.number().transform((week) => clampWeek(week) || undefined)),
});

/**
 * The public schedule, a week at a time. The six weeks the backend serves
 * load once (beside the page), so moving between weeks reads nothing new.
 */
export const Route = createFileRoute("/$handle/schedule")({
  validateSearch: searchSchema,
  loader: async (opts) => {
    const slug = opts.params.handle;
    const now = minuteNow();
    const [handles, data] = await load(opts.context.queryClient, {
      page: swr(convexQuery(api.publicStudio.page), { slug }),
      schedule: swr(convexQuery(api.publicStudio.schedule), { now, slug, weeks: SCHEDULE_WEEKS }),
    });
    const page = data.page;
    if (page?.kind !== "studio") {
      return { head: null, now, schedule: handles.schedule };
    }
    const locale = studioLocale({ studio: page.studio, wanted: opts.context.localeChoice() });
    const studio = page.studio;
    return {
      head: studioHead({
        description: m.site_schedule_meta_description({ studio: studio.name }, { locale }),
        jsonLd: null,
        locale,
        path: "/schedule",
        studio,
        title: m.site_schedule_meta_title({ studio: studio.name }, { locale }),
      }),
      now,
      schedule: handles.schedule,
    };
  },
  head: (ctx) => ctx.loaderData?.head ?? {},
  component: SchedulePage,
});

function SchedulePage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const site = useStudioSite();
  const [scheduleThenable] = useQuery(convexQuery(api.publicStudio.schedule), data.schedule);
  const schedule = use(scheduleThenable);
  const viewerTimeZone = useViewerTimeZone();
  const studio = site.page.studio;
  const week = search.week ?? 0;
  const monday = scheduleWeekStart({ now: data.now, timeZone: studio.timeZone, week });

  return (
    <PublicScheduleView
      days={weekDays({ days: schedule?.days ?? [], monday })}
      locale={site.locale}
      monday={monday}
      studio={studio}
      today={toLocalDate(data.now, studio.timeZone)}
      viewerTimeZone={viewerTimeZone}
      week={week}
    />
  );
}
