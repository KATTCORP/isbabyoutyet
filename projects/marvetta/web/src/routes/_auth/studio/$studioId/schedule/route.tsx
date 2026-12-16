import { load, swr, useInfiniteQuery, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { convexPaginatedQuery, convexQuery } from "@workspace/convex-query";
import type { ConvexPaginatedQueryHandle, ConvexQueryHandle } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import {
  DAY_MS,
  addDays,
  startOfLocalDay,
  startOfWeek,
  toLocalDate,
} from "@marvetta/backend/src/zonedTime";
import { use } from "react";

import {
  PastView,
  ScheduleView,
  UpcomingView,
  WeekView,
} from "@/components/manage/schedule/schedule-view";
import { minuteNow } from "@/lib/now";
import { scheduleSearchSchema } from "@/lib/schedule-search";
import type { ScheduleSearch } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";

/** How far ahead the upcoming list reaches (the backend's maximum range). */
const UPCOMING_DAYS = 35;
const PAST_PAGE = 20;

/**
 * The studio's schedule: a week grid, the upcoming sessions as a list, or
 * past sessions page by page (`?view=`), with the session panel opening
 * over it as a child route.
 */
export const Route = createFileRoute("/_auth/studio/$studioId/schedule")({
  validateSearch: scheduleSearchSchema,
  loaderDeps: (opts) => ({ view: opts.search.view, week: opts.search.week ?? null }),
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    // The range is on the studio's clock, so it needs the studio's time
    // zone. It comes from `studios.mine`, which the studio layout loads
    // beside this loader (one request, cached after the first page), so
    // waiting for it adds no round trip of its own.
    const [, first] = await load(opts.context.queryClient, {
      mine: swr(convexQuery(api.studios.mine), {}),
    });
    const studio = first.mine.find((row) => row.studio._id === studioId)?.studio;
    if (!studio) {
      throw notFound();
    }
    const timeZone = studio.timeZone;
    const today = toLocalDate(minuteNow(), timeZone);
    const startOfToday = startOfLocalDay({ date: today, timeZone });
    const week = startOfWeek(opts.deps.week ?? today);

    if (opts.deps.view === "past") {
      const [handles] = await load(opts.context.queryClient, {
        past: swr(convexPaginatedQuery(api.schedule.past), {
          args: { now: startOfToday, studioId },
          numItems: PAST_PAGE,
        }),
      });
      return { days: null, past: handles.past, today, week };
    }
    const [handles] = await load(opts.context.queryClient, {
      days: swr(
        convexQuery(api.schedule.range),
        opts.deps.view === "week"
          ? {
              from: startOfLocalDay({ date: week, timeZone }),
              studioId,
              to: startOfLocalDay({ date: addDays({ date: week, days: 7 }), timeZone }),
            }
          : { from: startOfToday, studioId, to: startOfToday + UPCOMING_DAYS * DAY_MS },
      ),
    });
    return { days: handles.days, past: null, today, week };
  },
  head: () => ({ meta: [{ title: m.schedule_meta_title() }] }),
  component: SchedulePage,
});

function SchedulePage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const params = Route.useParams();

  return (
    <ScheduleView search={search} studioId={params.studioId} today={data.today}>
      {data.past ? (
        <PastSessions handle={data.past} search={search} studioId={params.studioId} />
      ) : null}
      {data.days ? (
        <ScheduleDays
          handle={data.days}
          search={search}
          studioId={params.studioId}
          today={data.today}
          week={data.week}
        />
      ) : null}
      <Outlet />
    </ScheduleView>
  );
}

function ScheduleDays(props: {
  handle: ConvexQueryHandle<typeof api.schedule.range>;
  search: ScheduleSearch;
  studioId: Id<"studios">;
  today: string;
  week: string;
}) {
  const [daysThenable] = useQuery(convexQuery(api.schedule.range), props.handle);
  const days = use(daysThenable);
  return props.search.view === "week" ? (
    <WeekView
      days={days}
      search={props.search}
      studioId={props.studioId}
      today={props.today}
      week={props.week}
    />
  ) : (
    <UpcomingView days={days} search={props.search} studioId={props.studioId} today={props.today} />
  );
}

function PastSessions(props: {
  handle: ConvexPaginatedQueryHandle<typeof api.schedule.past>;
  search: ScheduleSearch;
  studioId: Id<"studios">;
}) {
  const [pastThenable, past] = useInfiniteQuery(
    convexPaginatedQuery(api.schedule.past),
    props.handle,
  );
  const pages = use(pastThenable);
  return (
    <PastView
      hasMore={past.hasNextPage}
      loadingMore={past.isFetchingNextPage}
      onLoadMore={() => {
        void past.fetchNextPage();
      }}
      rows={pages.pages.flatMap((page) => page.page)}
      search={props.search}
      studioId={props.studioId}
    />
  );
}
