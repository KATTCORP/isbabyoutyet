import { Link } from "@tanstack/react-router";
import { currentTheme } from "@marvetta/backend/src/studioOptions";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import type { ScheduleRow } from "@marvetta/backend/convex/schedule";
import { spotsLeft } from "@marvetta/backend/src/bookingRules";
import { toLocalDate, toZonedParts } from "@marvetta/backend/src/zonedTime";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  CalendarPlusIcon,
  PauseCircleIcon,
  SparklesIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { SessionRow } from "@/components/manage/session-row";
import { StudioPreviewCard } from "@/components/manage/studio-preview";
import { EmptyState, Panel } from "@/components/manage/ui";
import {
  formatCount,
  formatLocalDate,
  formatMoney,
  formatPercent,
  formatRelative,
  formatTime,
  initials,
  localized,
} from "@/lib/format";
import { studioPageAddress, studioPagePath } from "@/lib/site";
import { weekSearch } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";

type Stats = FunctionReturnType<typeof api.dashboard.stats>;
type Settings = FunctionReturnType<typeof api.studios.settings>;
type ScheduleDays = FunctionReturnType<typeof api.schedule.range>;

export type DashboardViewProps = {
  coachName: string;
  newClients: Array<Doc<"customers">>;
  now: number;
  onResumeBooking: () => void;
  resuming: boolean;
  settings: Settings;
  stats: Stats;
  /** The next seven days from now, cancelled sessions included. */
  upcoming: ScheduleDays;
};

function greeting(opts: { name: string; now: number; timeZone: string }): string {
  const hour = Number(toZonedParts(opts.now, opts.timeZone).time.slice(0, 2));
  const name = opts.name.trim().split(/\s+/)[0] ?? "";
  if (hour >= 5 && hour < 12) {
    return m.dashboard_greeting_morning({ name });
  }
  if (hour >= 12 && hour < 18) {
    return m.dashboard_greeting_afternoon({ name });
  }
  return m.dashboard_greeting_evening({ name });
}

function todaySummary(rows: Array<ScheduleRow>): string {
  const held = rows.filter((row) => row.session.status === "scheduled");
  const booked = held.reduce((sum, row) => sum + row.session.bookedCount, 0);
  if (held.length === 0) {
    return m.dashboard_today_none();
  }
  return held.length === 1
    ? m.dashboard_today_one({ booked })
    : m.dashboard_today_many({ booked, count: held.length });
}

/**
 * The studio's overview: a greeting, the day's sessions, the numbers that
 * matter this month, who is queueing, new clients and the public page.
 *
 * @internal
 */
export function DashboardView(props: DashboardViewProps) {
  const studio = props.settings.studio;
  const today = toLocalDate(props.now, studio.timeZone);
  const todayRows = props.stats.today;
  const laterRows = props.upcoming
    .filter((day) => day.localDate !== today)
    .flatMap((day) => day.rows)
    .filter((row) => row.session.status === "scheduled")
    .slice(0, 6);
  const queues = props.upcoming
    .flatMap((day) => day.rows)
    .filter((row) => row.session.status === "scheduled" && row.session.waitlistCount > 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="rise-in flex flex-col gap-1.5 pb-2">
        <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          {formatLocalDate({ date: today, style: "long" })}
        </p>
        <h1 className="font-display text-[2.2rem] leading-[1.05] font-semibold tracking-tight sm:text-[2.9rem]">
          {greeting({ name: props.coachName, now: props.now, timeZone: studio.timeZone })}
        </h1>
        <p className="text-[1.02rem] text-muted-foreground">{todaySummary(todayRows)}</p>
      </header>

      {studio.bookingState === "paused" ? (
        <PausedBanner onResume={props.onResumeBooking} resuming={props.resuming} />
      ) : null}

      <StatsRow stats={props.stats} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Panel
            action={
              <Link
                className="text-sm font-medium text-muted-foreground hover:text-foreground"
                params={{ studioId: studio._id }}
                search={weekSearch(today)}
                to="/studio/$studioId/schedule"
              >
                {m.dashboard_open_schedule()}
              </Link>
            }
            className=""
            title={m.dashboard_today()}
          >
            {todayRows.length === 0 ? (
              <EmptyState
                action={null}
                description={
                  laterRows.length > 0
                    ? m.dashboard_free_day_description()
                    : m.dashboard_empty_schedule_description()
                }
                icon={CalendarPlusIcon}
                title={laterRows.length > 0 ? m.dashboard_free_day() : m.dashboard_empty_schedule()}
              />
            ) : (
              <div className="divide-y divide-border/60 pb-2">
                {todayRows.map((row) => (
                  <SessionRow key={row.session._id} row={row} studioId={studio._id} />
                ))}
              </div>
            )}
          </Panel>

          <Panel action={null} className="" title={m.dashboard_coming_up()}>
            {laterRows.length === 0 ? (
              <EmptyState
                action={
                  <Link
                    className={buttonVariants({ variant: "outline" })}
                    params={{ studioId: studio._id }}
                    to="/studio/$studioId/offerings"
                  >
                    {m.dashboard_go_to_offerings()}
                  </Link>
                }
                description={m.dashboard_empty_schedule_description()}
                icon={SparklesIcon}
                title={m.dashboard_nothing_coming()}
              />
            ) : (
              <UpcomingList rows={laterRows} studioId={studio._id} />
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          {studio.handle === null ? <ClaimAddressCard settings={props.settings} /> : null}
          <QueuesPanel rows={queues} studioId={studio._id} />
          <NewClientsPanel
            clients={props.newClients}
            count={props.stats.newClientsThisMonth}
            now={props.now}
            studioId={studio._id}
          />
          <Panel action={null} className="overflow-hidden" title={m.shell_public_page()}>
            <div className="flex flex-col gap-4 px-5 pt-1 pb-5">
              <StudioPreviewCard
                accent={studio.accent}
                compact={false}
                name={studio.name}
                tagline={localized(studio.tagline)}
                theme={currentTheme(studio.theme)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">
                  {studioPageAddress(props.settings.slug)}
                </span>
                <span className="flex gap-2">
                  <Link
                    className={buttonVariants({ size: "sm", variant: "ghost" })}
                    params={{ studioId: studio._id }}
                    to="/studio/$studioId/settings/look"
                  >
                    {m.dashboard_change_look()}
                  </Link>
                  <a
                    className={buttonVariants({ size: "sm", variant: "outline" })}
                    href={studioPagePath(props.settings.slug)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {m.dashboard_open_page()}
                    <ArrowUpRightIcon />
                  </a>
                </span>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function PausedBanner(props: { onResume: () => void; resuming: boolean }) {
  return (
    <div className="rise-in flex flex-col gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 px-5 py-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
      <div className="flex items-start gap-3">
        <PauseCircleIcon className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div className="flex flex-col gap-0.5">
          <p className="font-semibold">{m.dashboard_paused_title()}</p>
          <p className="text-sm opacity-80">{m.dashboard_paused_body()}</p>
        </div>
      </div>
      <Button
        aria-busy={props.resuming}
        className="bg-amber-950 text-amber-50 hover:bg-amber-900 dark:bg-amber-200 dark:text-amber-950"
        disabled={props.resuming}
        onClick={props.onResume}
        type="button"
      >
        {props.resuming ? <Spinner className="size-4" /> : null}
        {m.dashboard_resume_booking()}
      </Button>
    </div>
  );
}

function StatTile(props: { caption: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-border/70 bg-card px-3.5 py-3 sm:gap-2 sm:px-5 sm:py-4">
      {/* Two lines on a phone rather than "Bookings this …"; the tiles stay one height. */}
      <span className="line-clamp-2 min-h-[2lh] text-xs leading-snug font-medium text-muted-foreground sm:line-clamp-1 sm:min-h-0 sm:text-sm">
        {props.label}
      </span>
      <span className="mt-auto font-display text-[1.5rem] leading-none font-semibold tracking-tight tabular-nums sm:text-[2rem]">
        {props.value}
      </span>
      <span className="hidden text-xs text-muted-foreground sm:block">{props.caption}</span>
    </div>
  );
}

/** Growth above this (300 %) shows last month's amount without a percentage. */
const MAX_SHOWN_GROWTH = 3;

function RevenueChange(props: { stats: Stats }) {
  const revenue = props.stats.revenue;
  if (revenue.lastMonthOre <= 0) {
    return <>{m.dashboard_first_month()}</>;
  }
  const change = (revenue.thisMonthOre - revenue.lastMonthOre) / revenue.lastMonthOre;
  const up = change >= 0;
  const amount = formatMoney({ currency: props.stats.currency, ore: revenue.lastMonthOre });
  // From a tiny first month, "+833 %" says less than the amount itself.
  if (change > MAX_SHOWN_GROWTH) {
    return <>{m.dashboard_vs_last_month({ amount })}</>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-semibold",
          up ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400",
        )}
      >
        {up ? <ArrowUpRightIcon className="size-3" /> : <ArrowDownRightIcon className="size-3" />}
        {formatPercent(Math.abs(change))}
      </span>
      {m.dashboard_vs_last_month({ amount })}
    </span>
  );
}

function StatsRow(props: { stats: Stats }) {
  const stats = props.stats;
  return (
    <div className="rise-in grid grid-cols-3 gap-2.5 sm:gap-3 lg:grid-cols-4">
      <div className="col-span-3 flex flex-col gap-2 rounded-2xl bg-foreground px-5 py-4 text-background lg:col-span-1">
        <span className="text-sm font-medium opacity-70">{m.dashboard_revenue()}</span>
        <span className="font-display text-[2rem] leading-none font-semibold tracking-tight tabular-nums">
          {formatMoney({ currency: stats.currency, ore: stats.revenue.thisMonthOre })}
        </span>
        <span className="text-xs opacity-80 [&_.text-emerald-700]:text-emerald-300 [&_.text-rose-700]:text-rose-300">
          <RevenueChange stats={stats} />
        </span>
        {stats.revenue.otherCurrencies.length > 0 ? (
          // Paid before a currency change: named apart, never added in.
          <span className="text-xs opacity-80">
            {m.dashboard_revenue_other({
              amounts: stats.revenue.otherCurrencies
                .map((other) => formatMoney({ currency: other.currency, ore: other.thisMonthOre }))
                .join(", "),
            })}
          </span>
        ) : null}
      </div>
      <StatTile
        caption={m.dashboard_week_caption()}
        label={m.dashboard_bookings_week()}
        value={formatCount(stats.bookingsThisWeek)}
      />
      <StatTile
        caption={
          stats.attendanceRate === null ? m.dashboard_after_first() : m.dashboard_past_8_weeks()
        }
        label={m.dashboard_attendance()}
        value={stats.attendanceRate === null ? "–" : formatPercent(stats.attendanceRate)}
      />
      <StatTile
        caption={stats.fillRate === null ? m.dashboard_after_first() : m.dashboard_past_8_weeks()}
        label={m.dashboard_fill_rate()}
        value={stats.fillRate === null ? "–" : formatPercent(stats.fillRate)}
      />
    </div>
  );
}

function UpcomingList(props: { rows: Array<ScheduleRow>; studioId: Doc<"studios">["_id"] }) {
  const days: Array<{ localDate: string; rows: Array<ScheduleRow> }> = [];
  for (const row of props.rows) {
    const day = days.at(-1);
    if (day?.localDate === row.session.localDate) {
      day.rows.push(row);
    } else {
      days.push({ localDate: row.session.localDate, rows: [row] });
    }
  }
  return (
    <div className="flex flex-col pb-2">
      {days.map((day) => (
        <div key={day.localDate}>
          <p className="px-5 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {formatLocalDate({ date: day.localDate, style: "medium" })}
          </p>
          <div className="divide-y divide-border/60">
            {day.rows.map((row) => (
              <SessionRow key={row.session._id} row={row} studioId={props.studioId} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function QueuesPanel(props: { rows: Array<ScheduleRow>; studioId: Doc<"studios">["_id"] }) {
  return (
    <Panel action={null} className="" title={m.dashboard_queues()}>
      {props.rows.length === 0 ? (
        <p className="px-5 pt-1 pb-5 text-sm text-muted-foreground">{m.dashboard_no_queues()}</p>
      ) : (
        <ul className="flex flex-col gap-2 px-3 pb-3">
          {props.rows.map((row) => {
            const free = spotsLeft(row.session);
            return (
              <li key={row.session._id}>
                <Link
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                    free > 0 ? "bg-studio-soft hover:bg-studio-soft/70" : "hover:bg-muted",
                  )}
                  params={{ sessionId: row.session._id, studioId: props.studioId }}
                  search={weekSearch(row.session.localDate)}
                  to="/studio/$studioId/schedule/$sessionId"
                >
                  <span className="flex size-9 shrink-0 flex-col items-center justify-center rounded-lg bg-background text-studio-ink ring-1 ring-border/70">
                    <span className="text-sm leading-none font-bold tabular-nums">
                      {row.session.waitlistCount}
                    </span>
                    <UsersRoundIcon className="mt-0.5 size-2.5" />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">
                      {localized(row.offering.title)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatLocalDate({ date: row.session.localDate, style: "medium" })}
                      {" · "}
                      {formatTime({ at: row.session.startsAt, timeZone: row.session.timeZone })}
                    </span>
                  </span>
                  <span className="ml-auto text-right text-xs font-semibold text-studio-ink">
                    {free > 0 ? m.dashboard_spot_free({ count: free }) : m.session_full()}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function NewClientsPanel(props: {
  clients: Array<Doc<"customers">>;
  count: number;
  now: number;
  studioId: Doc<"studios">["_id"];
}) {
  return (
    <Panel
      action={
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {m.dashboard_new_this_month({ count: props.count })}
        </span>
      }
      className=""
      title={m.dashboard_new_clients()}
    >
      {props.clients.length === 0 ? (
        <p className="px-5 pt-1 pb-5 text-sm text-muted-foreground">{m.dashboard_no_clients()}</p>
      ) : (
        <ul className="flex flex-col px-3 pb-3">
          {props.clients.map((client) => (
            <li key={client._id}>
              <Link
                className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted"
                params={{ customerId: client._id, studioId: props.studioId }}
                to="/studio/$studioId/clients/$customerId"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-studio-soft text-xs font-semibold text-studio-ink">
                  {initials(client.name)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{client.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{client.email}</span>
                </span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {formatRelative({ at: client.createdAt, now: props.now })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ClaimAddressCard(props: { settings: Settings }) {
  return (
    <section className="rise-in flex flex-col gap-3 rounded-2xl border border-studio/30 bg-studio-soft px-5 py-4 text-studio-ink">
      <div className="flex items-center gap-2">
        <AtSignIcon className="size-4" />
        <h2 className="font-semibold">{m.dashboard_claim_title()}</h2>
      </div>
      <p className="text-sm">
        {m.dashboard_claim_body({ address: studioPageAddress(props.settings.slug) })}
      </p>
      <Link
        className={cn(
          buttonVariants({ size: "sm" }),
          "self-start bg-studio text-studio-contrast hover:bg-studio/90",
        )}
        params={{ studioId: props.settings.studio._id }}
        search={{ handle: props.settings.suggestedHandle ?? "" }}
        to="/studio/$studioId/settings/address"
      >
        {props.settings.suggestedHandle
          ? m.dashboard_claim_cta({ handle: props.settings.suggestedHandle })
          : m.dashboard_claim_cta_plain()}
      </Link>
    </section>
  );
}
