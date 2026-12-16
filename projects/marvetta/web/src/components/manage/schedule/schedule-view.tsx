import { Link } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { ScheduleRow } from "@marvetta/backend/convex/schedule";
import { spotsLeft } from "@marvetta/backend/src/bookingRules";
import { addDays, startOfWeek } from "@marvetta/backend/src/zonedTime";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import {
  CalendarClockIcon,
  CalendarRangeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState, FillBar, KindBadge, PageHeader, Panel } from "@/components/manage/ui";
import {
  formatLocalDate,
  formatPercent,
  formatTime,
  localDayNumber,
  localized,
} from "@/lib/format";
import type { ScheduleSearch, ScheduleView as ScheduleViewKey } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";

type ScheduleDays = FunctionReturnType<typeof api.schedule.range>;

const TABS: ReadonlyArray<{ label: () => string; view: ScheduleViewKey }> = [
  { label: m.schedule_tab_week, view: "week" },
  { label: m.schedule_tab_list, view: "list" },
  { label: m.schedule_tab_past, view: "past" },
];

/**
 * The schedule's frame: title, the Week / Upcoming / Past switch, and the
 * active view (with the session panel's outlet) as children.
 *
 * @internal
 */
export function ScheduleView(props: {
  children: ReactNode;
  search: ScheduleSearch;
  studioId: Id<"studios">;
  today: string;
}) {
  return (
    <div className="flex flex-col">
      <PageHeader
        actions={
          <nav
            aria-label={m.schedule_views_label()}
            className="inline-flex rounded-xl border border-border/70 bg-card p-1"
          >
            {TABS.map((tab) => (
              <Link
                aria-current={props.search.view === tab.view ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                  props.search.view === tab.view
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={tab.view}
                params={{ studioId: props.studioId }}
                search={{
                  view: tab.view,
                  week: tab.view === "week" ? props.search.week : undefined,
                }}
                to="/studio/$studioId/schedule"
              >
                {tab.label()}
              </Link>
            ))}
          </nav>
        }
        description={m.schedule_description()}
        eyebrow={formatLocalDate({ date: props.today, style: "long" })}
        title={m.schedule_title()}
      />
      {props.children}
    </div>
  );
}

/** A link that opens a session's panel over the schedule, keeping the view. */
function SessionLink(props: {
  children: ReactNode;
  className: string;
  search: ScheduleSearch;
  sessionId: Id<"sessions">;
  studioId: Id<"studios">;
}) {
  return (
    <Link
      className={props.className}
      params={{ sessionId: props.sessionId, studioId: props.studioId }}
      resetScroll={false}
      search={props.search}
      state={{ overlay: true }}
      to="/studio/$studioId/schedule/$sessionId"
    >
      {props.children}
    </Link>
  );
}

function weekSummary(rows: Array<ScheduleRow>): string {
  const held = rows.filter((row) => row.session.status === "scheduled");
  const booked = held.reduce((sum, row) => sum + row.session.bookedCount, 0);
  const groups = held.filter((row) => row.session.kind !== "pt");
  const capacity = groups.reduce((sum, row) => sum + row.session.capacity, 0);
  const groupBooked = groups.reduce((sum, row) => sum + row.session.bookedCount, 0);
  return m.schedule_week_summary({
    booked,
    fill: capacity === 0 ? "–" : formatPercent(groupBooked / capacity),
    sessions: held.length,
  });
}

/**
 * Seven days side by side on a desktop, with prev / this week / next; on a
 * phone the same week as a list of days.
 *
 * @internal
 */
export function WeekView(props: {
  days: ScheduleDays;
  search: ScheduleSearch;
  studioId: Id<"studios">;
  today: string;
  week: string;
}) {
  const dates = Array.from({ length: 7 }, (_, index) => addDays({ date: props.week, days: index }));
  const rowsOn = (date: string) => props.days.find((day) => day.localDate === date)?.rows ?? [];
  const rows = props.days.flatMap((day) => day.rows);
  const navClass = buttonVariants({ size: "sm", variant: "outline" });

  return (
    <div className="rise-in flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="font-display text-xl font-semibold tracking-tight">
            {m.schedule_week_range({
              from: formatLocalDate({ date: props.week, style: "short" }),
              to: formatLocalDate({ date: addDays({ date: props.week, days: 6 }), style: "short" }),
            })}
          </h2>
          <p className="text-sm text-muted-foreground">{weekSummary(rows)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            aria-label={m.schedule_prev_week()}
            className={cn(navClass, "px-2")}
            params={{ studioId: props.studioId }}
            search={{ view: "week", week: addDays({ date: props.week, days: -7 }) }}
            to="/studio/$studioId/schedule"
          >
            <ChevronLeftIcon />
          </Link>
          <Link
            className={navClass}
            params={{ studioId: props.studioId }}
            search={{ view: "week", week: undefined }}
            to="/studio/$studioId/schedule"
          >
            {m.schedule_this_week()}
          </Link>
          <Link
            aria-label={m.schedule_next_week()}
            className={cn(navClass, "px-2")}
            params={{ studioId: props.studioId }}
            search={{ view: "week", week: addDays({ date: props.week, days: 7 }) }}
            to="/studio/$studioId/schedule"
          >
            <ChevronRightIcon />
          </Link>
        </div>
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-border/70 bg-card lg:grid lg:grid-cols-7 lg:divide-x lg:divide-border/60">
        {dates.map((date) => {
          const isToday = date === props.today;
          const isPast = date < props.today;
          const dayRows = rowsOn(date);
          return (
            <section
              aria-label={formatLocalDate({ date, style: "long" })}
              className={cn(
                "flex min-h-[26rem] min-w-0 flex-col",
                isToday && "bg-studio-soft/40",
                isPast && "bg-muted/30 [&_a]:opacity-75",
              )}
              key={date}
            >
              <header className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2.5">
                <span
                  className={cn(
                    "text-xs font-semibold tracking-wide uppercase",
                    isToday ? "text-studio-ink" : "text-muted-foreground",
                  )}
                >
                  {formatLocalDate({ date, style: "weekday" })}
                </span>
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full font-display text-sm font-semibold tabular-nums",
                    isToday && "bg-studio text-studio-contrast",
                  )}
                >
                  {localDayNumber(date)}
                </span>
              </header>
              <div className="flex flex-col gap-2 p-2">
                {dayRows.map((row) => (
                  <WeekCard
                    key={row.session._id}
                    row={row}
                    search={props.search}
                    studioId={props.studioId}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 lg:hidden">
        {rows.length === 0 ? (
          <Panel action={null} className="" title={null}>
            <EmptyWeek />
          </Panel>
        ) : (
          dates
            .filter((date) => rowsOn(date).length > 0)
            .map((date) => (
              <DayPanel
                date={date}
                key={date}
                rows={rowsOn(date)}
                search={props.search}
                studioId={props.studioId}
                today={props.today}
              />
            ))
        )}
      </div>
      {rows.length === 0 ? (
        <p className="hidden text-center text-sm text-muted-foreground lg:block">
          {m.schedule_empty_week_description()}
        </p>
      ) : null}
    </div>
  );
}

function EmptyWeek() {
  return (
    <EmptyState
      action={null}
      description={m.schedule_empty_week_description()}
      icon={CalendarRangeIcon}
      title={m.schedule_empty_week()}
    />
  );
}

function WeekCard(props: { row: ScheduleRow; search: ScheduleSearch; studioId: Id<"studios"> }) {
  const session = props.row.session;
  const cancelled = session.status === "cancelled";
  const full = !cancelled && spotsLeft(session) === 0;
  return (
    <SessionLink
      className={cn(
        "group flex flex-col gap-1.5 rounded-xl border px-2.5 py-2 transition-all hover:-translate-y-px hover:shadow-sm",
        cancelled
          ? "border-dashed border-border bg-transparent opacity-60"
          : full
            ? "border-studio/30 bg-studio-soft hover:border-studio/60"
            : "border-border/70 bg-background hover:border-studio/50",
      )}
      search={props.search}
      sessionId={session._id}
      studioId={props.studioId}
    >
      <span className="flex items-center justify-between gap-1">
        <span className="text-xs font-semibold tabular-nums">
          {formatTime({ at: session.startsAt, timeZone: session.timeZone })}
        </span>
        <KindBadge kind={props.row.offering.kind} />
      </span>
      <span
        className={cn(
          "line-clamp-2 text-[0.82rem] leading-snug font-medium",
          cancelled && "line-through",
        )}
      >
        {localized(props.row.offering.title)}
      </span>
      {cancelled ? (
        <span className="text-xs font-medium text-destructive">{m.session_cancelled()}</span>
      ) : (
        <span className="flex flex-col gap-1">
          <FillBar booked={session.bookedCount} capacity={session.capacity} className="w-full" />
          <span className="flex items-center justify-between text-[0.7rem] text-muted-foreground tabular-nums">
            {full ? (
              <span className="font-semibold text-studio-ink">{m.session_full()}</span>
            ) : (
              m.fill_count({ booked: session.bookedCount, capacity: session.capacity })
            )}
            {session.waitlistCount > 0 ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-studio-ink">
                <UsersRoundIcon className="size-3" />
                {session.waitlistCount}
              </span>
            ) : null}
          </span>
        </span>
      )}
    </SessionLink>
  );
}

/** One session as a row: time, title, kind, fill and queue. */
function ListRow(props: { row: ScheduleRow; search: ScheduleSearch; studioId: Id<"studios"> }) {
  const session = props.row.session;
  const cancelled = session.status === "cancelled";
  const full = !cancelled && spotsLeft(session) === 0;
  return (
    <SessionLink
      className={cn(
        "group grid grid-cols-[3.6rem_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3.5 transition-colors hover:bg-muted/50",
        cancelled && "opacity-60",
      )}
      search={props.search}
      sessionId={session._id}
      studioId={props.studioId}
    >
      <span className="font-display text-lg leading-none font-semibold tabular-nums">
        {formatTime({ at: session.startsAt, timeZone: session.timeZone })}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className={cn("truncate font-medium", cancelled && "line-through")}>
          {localized(props.row.offering.title)}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <KindBadge kind={props.row.offering.kind} />
          {cancelled ? (
            <span className="text-xs font-medium text-destructive">{m.session_cancelled()}</span>
          ) : null}
          {session.waitlistCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-studio-ink">
              <UsersRoundIcon className="size-3" />
              {m.session_waiting({ count: session.waitlistCount })}
            </span>
          ) : null}
        </span>
      </span>
      <span className="flex items-center gap-3">
        {cancelled ? null : (
          <span className="flex flex-col items-end gap-1.5 sm:w-28">
            <span className="text-xs text-muted-foreground tabular-nums">
              {full ? (
                <span className="font-semibold text-studio-ink">{m.session_full()}</span>
              ) : (
                m.fill_count({ booked: session.bookedCount, capacity: session.capacity })
              )}
            </span>
            <span className="hidden w-full sm:block">
              <FillBar
                booked={session.bookedCount}
                capacity={session.capacity}
                className="w-full"
              />
            </span>
          </span>
        )}
        <ChevronRightIcon className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
      </span>
    </SessionLink>
  );
}

function dayTitle(opts: { date: string; today: string }): string {
  if (opts.date === opts.today) {
    return m.schedule_today();
  }
  if (opts.date === addDays({ date: opts.today, days: 1 })) {
    return m.schedule_tomorrow();
  }
  return formatLocalDate({ date: opts.date, style: "long" });
}

function DayPanel(props: {
  date: string;
  rows: Array<ScheduleRow>;
  search: ScheduleSearch;
  studioId: Id<"studios">;
  today: string;
}) {
  return (
    <Panel
      action={
        props.date === props.today || props.date === addDays({ date: props.today, days: 1 }) ? (
          <span className="text-xs font-medium text-muted-foreground">
            {formatLocalDate({ date: props.date, style: "medium" })}
          </span>
        ) : null
      }
      className=""
      title={dayTitle({ date: props.date, today: props.today })}
    >
      <div className="divide-y divide-border/60 pb-2">
        {props.rows.map((row) => (
          <ListRow
            key={row.session._id}
            row={row}
            search={props.search}
            studioId={props.studioId}
          />
        ))}
      </div>
    </Panel>
  );
}

function weekTitle(opts: { monday: string; today: string }): string {
  const thisWeek = startOfWeek(opts.today);
  if (opts.monday === thisWeek) {
    return m.schedule_this_week();
  }
  if (opts.monday === addDays({ date: thisWeek, days: 7 })) {
    return m.schedule_next_week();
  }
  return m.schedule_week_of({ date: formatLocalDate({ date: opts.monday, style: "short" }) });
}

/**
 * The next five weeks: a panel per week, its days inside.
 *
 * @internal
 */
export function UpcomingView(props: {
  days: ScheduleDays;
  search: ScheduleSearch;
  studioId: Id<"studios">;
  today: string;
}) {
  if (props.days.length === 0) {
    return (
      <Panel action={null} className="" title={null}>
        <EmptyState
          action={
            <Link
              className={buttonVariants({ variant: "outline" })}
              params={{ studioId: props.studioId }}
              to="/studio/$studioId/offerings"
            >
              {m.dashboard_go_to_offerings()}
            </Link>
          }
          description={m.schedule_empty_upcoming_description()}
          icon={CalendarClockIcon}
          title={m.schedule_empty_upcoming()}
        />
      </Panel>
    );
  }
  const weeks: Array<{ days: ScheduleDays; monday: string }> = [];
  for (const day of props.days) {
    const monday = startOfWeek(day.localDate);
    const last = weeks.at(-1);
    if (last?.monday === monday) {
      last.days.push(day);
    } else {
      weeks.push({ days: [day], monday });
    }
  }
  return (
    <div className="rise-in flex flex-col gap-5">
      {weeks.map((week) => (
        <Panel
          action={
            <span className="text-xs text-muted-foreground">
              {weekSummary(week.days.flatMap((day) => day.rows))}
            </span>
          }
          className=""
          key={week.monday}
          title={weekTitle({ monday: week.monday, today: props.today })}
        >
          <div className="flex flex-col pb-2">
            {week.days.map((day) => (
              <div key={day.localDate}>
                <p
                  className={cn(
                    "px-5 pt-3 pb-1 text-xs font-semibold tracking-wide uppercase",
                    day.localDate === props.today ? "text-studio-ink" : "text-muted-foreground",
                  )}
                >
                  {dayTitle({ date: day.localDate, today: props.today })}
                </p>
                <div className="divide-y divide-border/60">
                  {day.rows.map((row) => (
                    <ListRow
                      key={row.session._id}
                      row={row}
                      search={props.search}
                      studioId={props.studioId}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}

/**
 * Sessions before today, newest first, a page at a time.
 *
 * @internal
 */
export function PastView(props: {
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  rows: Array<ScheduleRow>;
  search: ScheduleSearch;
  studioId: Id<"studios">;
}) {
  if (props.rows.length === 0) {
    return (
      <Panel action={null} className="" title={null}>
        <EmptyState
          action={null}
          description={m.schedule_empty_past_description()}
          icon={HistoryIcon}
          title={m.schedule_empty_past()}
        />
      </Panel>
    );
  }
  return (
    <div className="rise-in flex flex-col gap-4">
      <Panel action={null} className="" title={null}>
        <div className="divide-y divide-border/60 py-1">
          {props.rows.map((row) => (
            <SessionLink
              className={cn(
                "group grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 transition-colors hover:bg-muted/50",
                row.session.status === "cancelled" && "opacity-60",
              )}
              key={row.session._id}
              search={props.search}
              sessionId={row.session._id}
              studioId={props.studioId}
            >
              <span className="flex flex-col">
                <span className="text-sm font-semibold">
                  {formatLocalDate({ date: row.session.localDate, style: "medium" })}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatTime({ at: row.session.startsAt, timeZone: row.session.timeZone })}
                </span>
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span
                  className={cn(
                    "truncate font-medium",
                    row.session.status === "cancelled" && "line-through",
                  )}
                >
                  {localized(row.offering.title)}
                </span>
                <KindBadge kind={row.offering.kind} />
              </span>
              <span className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                {row.session.status === "cancelled" ? (
                  <span className="font-medium text-destructive">{m.session_cancelled()}</span>
                ) : (
                  m.fill_count({ booked: row.session.bookedCount, capacity: row.session.capacity })
                )}
                <ChevronRightIcon className="size-4 text-muted-foreground/60" />
              </span>
            </SessionLink>
          ))}
        </div>
      </Panel>
      {props.hasMore ? (
        <Button
          aria-busy={props.loadingMore}
          className="self-center"
          disabled={props.loadingMore}
          onClick={props.onLoadMore}
          type="button"
          variant="outline"
        >
          {props.loadingMore ? <Spinner className="size-4" /> : null}
          {m.schedule_load_more()}
        </Button>
      ) : null}
    </div>
  );
}
