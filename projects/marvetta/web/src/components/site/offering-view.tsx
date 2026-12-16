import { Link } from "@tanstack/react-router";
import type {
  CourseBooking,
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import { cn } from "cn";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  kindName,
  levelName,
  minutesText,
  studioMoney,
  offeringWhen,
  spotsText,
} from "@/components/site/site-text";
import { BookButton, SessionClock } from "@/components/site/site-ui";
import { formatLocalDateIn, localizedIn } from "@/lib/format";
import { courseAction, sessionAction } from "@/lib/studio-site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * One offering's page: what it is, what it costs, and its dates. A class
 * or PT lists its upcoming sessions, each bookable; a course lists every
 * date and is booked once, as a whole. The booking step opens over it.
 *
 * @internal
 */
export function OfferingPageView(props: {
  children: ReactNode;
  course: CourseBooking | null;
  locale: Locale;
  offering: PublicOffering;
  sessions: ReadonlyArray<PublicSession>;
  studio: PublicStudio;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const offering = props.offering;
  const studio = props.studio;
  const description = localizedIn(offering.description, locale);
  const when = offeringWhen({ locale, offering, timeZone: studio.timeZone });
  const isCourse = offering.kind === "course";
  const facts: ReadonlyArray<{ label: string; value: string }> = [
    ...(when ? [{ label: m.site_offering_when({}, { locale }), value: when }] : []),
    {
      label: m.site_offering_length({}, { locale }),
      value: minutesText(offering.durationMinutes, locale),
    },
    { label: m.site_offering_level({}, { locale }), value: levelName(offering.level, locale) },
    {
      label: m.site_offering_group({}, { locale }),
      value:
        offering.kind === "pt"
          ? m.site_offering_one_to_one({}, { locale })
          : m.site_offering_group_size({ count: offering.capacity }, { locale }),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pt-8 pb-20 sm:px-8 sm:pt-12">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold text-site-muted transition-colors hover:text-site-ink"
        params={{ handle: studio.slug }}
        to="/$handle"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        {m.site_offering_back({ studio: studio.name }, { locale })}
      </Link>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-10">
          <header className="flex flex-col gap-5">
            <span className="site-label text-site-accent-ink">
              {kindName(offering.kind, locale)}
            </span>
            <h1 className="site-display text-[clamp(2.6rem,7vw,5rem)]">
              {localizedIn(offering.title, locale)}
            </h1>
            {localizedIn(offering.summary, locale) ? (
              <p className="max-w-2xl text-xl leading-relaxed text-site-muted">
                {localizedIn(offering.summary, locale)}
              </p>
            ) : null}
          </header>
          {description ? (
            <p className="site-dropcap max-w-2xl text-lg leading-relaxed">{description}</p>
          ) : null}

          <section aria-labelledby="dates-title" className="flex flex-col gap-4">
            <h2 className="site-display text-2xl" id="dates-title">
              {isCourse
                ? m.site_offering_course_dates({}, { locale })
                : m.site_offering_upcoming({}, { locale })}
            </h2>
            {isCourse ? (
              <p className="text-sm text-site-muted">
                {m.site_offering_course_note({}, { locale })}
              </p>
            ) : null}
            {props.sessions.length === 0 ? (
              <p className="text-site-muted">{m.site_offering_no_sessions({}, { locale })}</p>
            ) : (
              <ol className="flex flex-col divide-y divide-site-line border-y border-site-line">
                {props.sessions.map((session) => (
                  <DateRow
                    key={session._id}
                    locale={locale}
                    session={session}
                    studio={studio}
                    viewerTimeZone={props.viewerTimeZone}
                  />
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="site-card flex flex-col gap-6 p-6 sm:p-7">
            <div className="flex flex-col gap-1">
              <span className="site-label text-site-muted">
                {m.site_offering_price({}, { locale })}
              </span>
              <span className="site-display site-numerals text-5xl">
                {studioMoney({ locale, ore: offering.priceOre, studio })}
              </span>
              <span className="text-sm text-site-muted">
                {offering.kind === "course"
                  ? m.site_price_whole_course({}, { locale })
                  : m.site_price_each_session({}, { locale })}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-site-line pt-5 text-sm">
              {facts.map((fact) => (
                <div
                  className={cn("flex flex-col gap-0.5", fact.value.length > 22 && "col-span-2")}
                  key={fact.label}
                >
                  <dt className="text-site-muted">{fact.label}</dt>
                  <dd className="font-semibold">{fact.value}</dd>
                </div>
              ))}
            </dl>
            {props.course ? (
              <CourseBox
                course={props.course}
                locale={locale}
                offering={offering}
                studio={studio}
              />
            ) : null}
            <p className="text-xs leading-relaxed text-site-muted">
              {m.site_offering_pay_note({ hours: studio.cancellationWindowHours }, { locale })}
            </p>
          </div>
        </aside>
      </div>
      {props.children}
    </div>
  );
}

function CourseBox(props: {
  course: CourseBooking;
  locale: Locale;
  offering: PublicOffering;
  studio: PublicStudio;
}) {
  const locale = props.locale;
  const action = courseAction({ course: props.course, studio: props.studio });
  return (
    <div className="flex flex-col gap-3">
      {action === "book" ? (
        <span className="site-chip self-start">{spotsText({ locale, session: props.course })}</span>
      ) : null}
      <BookButton
        action={action}
        className="w-full"
        handle={props.studio.slug}
        label={action === "book" ? m.site_offering_book_course({}, { locale }) : null}
        locale={locale}
        offeringId={props.offering._id}
        sessionId={null}
      />
      {action === "closed" ? (
        <p className="text-sm text-site-muted">{m.site_offering_course_closed({}, { locale })}</p>
      ) : null}
      {action === "waitlist" ? (
        <p className="text-sm text-site-muted">
          {m.site_offering_course_full({ studio: props.studio.name }, { locale })}
        </p>
      ) : null}
    </div>
  );
}

/** One dated session of the offering: date, time, spots, and booking for classes and PT. */
function DateRow(props: {
  locale: Locale;
  session: PublicSession;
  studio: PublicStudio;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const session = props.session;
  const action = sessionAction({ session, studio: props.studio });
  const cancelled = session.availability === "cancelled";
  const past = session.availability === "started";
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-5 gap-y-3 py-4",
        (cancelled || past) && "text-site-muted",
      )}
    >
      <span className={cn("w-40 font-semibold", cancelled && "line-through")}>
        {formatLocalDateIn({ date: session.localDate, locale, style: "long" })}
      </span>
      <SessionClock
        at={session.startsAt}
        className={cn("font-semibold", cancelled && "line-through")}
        locale={locale}
        timeZone={session.timeZone}
        viewerTimeZone={props.viewerTimeZone}
      />
      <span className="text-sm text-site-muted">
        {cancelled && session.cancelReason ? session.cancelReason : spotsText({ locale, session })}
      </span>
      {session.kind === "course" || cancelled || past ? null : (
        <BookButton
          action={action}
          className="ml-auto min-h-10 px-5 text-sm"
          handle={props.studio.slug}
          label={null}
          locale={locale}
          offeringId={session.offeringId}
          sessionId={session._id}
        />
      )}
    </li>
  );
}
