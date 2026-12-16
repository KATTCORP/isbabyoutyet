import { Link } from "@tanstack/react-router";
import type { PublicSession, PublicStudio } from "@marvetta/backend/convex/publicDto";
import { addDays } from "@marvetta/backend/src/zonedTime";
import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon, GlobeIcon } from "lucide-react";
import type { ReactNode } from "react";

import { dayHeading } from "@/components/site/site-text";
import { SessionRow } from "@/components/site/site-ui";
import { formatLocalDateIn } from "@/lib/format";
import { SCHEDULE_WEEKS, isoWeek } from "@/lib/studio-site";
import { zoneCity } from "@/lib/studio-time";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type ScheduleDay = { localDate: string; sessions: Array<PublicSession> };

/**
 * The public schedule, a week at a time (`?week=0…5`): sessions grouped by
 * day with spots left, full ones offering the waiting list, cancelled ones
 * struck through, all on the studio's clock with the visitor's beside it
 * when that differs.
 *
 * @internal
 */
export function PublicScheduleView(props: {
  days: ReadonlyArray<ScheduleDay>;
  locale: Locale;
  monday: string;
  studio: PublicStudio;
  today: string;
  viewerTimeZone: string | null;
  week: number;
}) {
  const locale = props.locale;
  const studio = props.studio;
  const handle = studio.slug;
  const sunday = addDays({ date: props.monday, days: 6 });
  const weekTitle =
    props.week === 0
      ? m.site_schedule_this_week({}, { locale })
      : props.week === 1
        ? m.site_schedule_next_week({}, { locale })
        : m.site_schedule_week_of(
            {
              from: formatLocalDateIn({ date: props.monday, locale, style: "short" }),
              to: formatLocalDateIn({ date: sunday, locale, style: "short" }),
            },
            { locale },
          );

  return (
    <div className="mx-auto w-full max-w-4xl px-5 pt-10 pb-20 sm:px-8 sm:pt-16">
      <header className="flex flex-col gap-6 border-b border-site-line pb-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-3">
            <span className="site-label text-site-accent-ink">
              {m.site_schedule_eyebrow({ number: isoWeek(props.monday) }, { locale })}
            </span>
            <h1 className="site-display site-heading">{m.site_schedule_title({}, { locale })}</h1>
          </div>
          <span className="inline-flex items-center gap-2 text-sm text-site-muted">
            <GlobeIcon aria-hidden="true" className="size-4" />
            {m.site_times_in({ city: zoneCity(studio.timeZone) }, { locale })}
          </span>
        </div>
        <nav aria-label={m.site_schedule_weeks({}, { locale })} className="flex items-center gap-2">
          <WeekArrow
            disabled={props.week === 0}
            handle={handle}
            label={m.site_schedule_prev({}, { locale })}
            week={props.week - 1}
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
          </WeekArrow>
          <ol className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
            {Array.from({ length: SCHEDULE_WEEKS }, (_, week) => {
              const monday = addDays({ date: props.monday, days: (week - props.week) * 7 });
              return (
                <li key={week}>
                  <Link
                    aria-current={week === props.week ? "page" : undefined}
                    className="flex min-w-16 flex-col items-center rounded-[var(--site-radius-sm)] border border-site-line px-3 py-1.5 text-xs font-semibold transition-colors hover:border-site-ink aria-[current=page]:border-site-accent aria-[current=page]:bg-site-accent aria-[current=page]:text-site-on-accent"
                    params={{ handle }}
                    search={{ week }}
                    to="/$handle/schedule"
                  >
                    <span className="site-numerals">
                      {formatLocalDateIn({ date: monday, locale, style: "short" })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <WeekArrow
            disabled={props.week >= SCHEDULE_WEEKS - 1}
            handle={handle}
            label={m.site_schedule_next({}, { locale })}
            week={props.week + 1}
          >
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </WeekArrow>
        </nav>
        <h2 className="site-display text-2xl">{weekTitle}</h2>
      </header>

      {props.days.length === 0 ? (
        <p className="py-16 text-center text-site-muted">{m.site_schedule_empty({}, { locale })}</p>
      ) : (
        <div className="flex flex-col">
          {props.days.map((day) => (
            <section
              aria-label={dayHeading({ date: day.localDate, locale, today: props.today })}
              className="grid gap-2 border-b border-site-line py-6 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8"
              key={day.localDate}
            >
              <h3
                className={cn(
                  "site-label pt-5 md:sticky md:top-4 md:self-start",
                  day.localDate === props.today ? "text-site-accent-ink" : "text-site-muted",
                )}
              >
                {dayHeading({ date: day.localDate, locale, today: props.today })}
              </h3>
              <ul className="flex flex-col divide-y divide-site-line">
                {day.sessions.map((session) => (
                  <SessionRow
                    key={session._id}
                    locale={locale}
                    session={session}
                    studio={studio}
                    viewerTimeZone={props.viewerTimeZone}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function WeekArrow(props: {
  children: ReactNode;
  disabled: boolean;
  handle: string;
  label: string;
  week: number;
}) {
  const className =
    "flex size-10 shrink-0 items-center justify-center rounded-full border border-site-line transition-colors hover:border-site-ink";
  if (props.disabled) {
    return (
      <span
        aria-disabled="true"
        aria-label={props.label}
        className={cn(className, "opacity-30")}
        role="link"
      >
        {props.children}
      </span>
    );
  }
  return (
    <Link
      aria-label={props.label}
      className={className}
      params={{ handle: props.handle }}
      search={{ week: props.week }}
      to="/$handle/schedule"
    >
      {props.children}
    </Link>
  );
}
