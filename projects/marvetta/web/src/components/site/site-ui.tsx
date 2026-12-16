/**
 * Building blocks every studio page shares: section headings, a session's
 * time on the studio's clock (and the visitor's), session cards and rows,
 * and offering cards. They read only the theme's variables.
 */
import { Link } from "@tanstack/react-router";
import type {
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import { cn } from "cn";
import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  actionLabel,
  dayHeading,
  kindName,
  levelName,
  minutesText,
  offeringPrice,
  offeringWhen,
  spotsText,
} from "@/components/site/site-text";
import { formatTimeIn, localizedIn } from "@/lib/format";
import { otherClock, zoneCity } from "@/lib/studio-time";
import { sessionAction } from "@/lib/studio-site";
import type { BookAction } from "@/lib/studio-site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A page section: a label, a heading, an optional link on the right. */
export function SiteSection(props: {
  action: ReactNode;
  children: ReactNode;
  className: string;
  eyebrow: string | null;
  id: string;
  title: string;
}) {
  return (
    <section
      aria-labelledby={`${props.id}-title`}
      className={cn("mx-auto w-full max-w-6xl scroll-mt-6 px-5 sm:px-8", props.className)}
      id={props.id}
    >
      <div className="site-section-head mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
        <div className="flex flex-col gap-3">
          <span aria-hidden="true" className="site-section-number" />
          {props.eyebrow ? (
            <span className="site-label text-site-accent-ink">{props.eyebrow}</span>
          ) : null}
          <h2 className="site-display site-heading" id={`${props.id}-title`}>
            {props.title}
          </h2>
        </div>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

/** "Full schedule →" and the like, beside a section heading. */
export function SectionLink(props: { children: ReactNode; handle: string }) {
  return (
    <Link
      className="group inline-flex items-center gap-1.5 text-sm font-bold"
      params={{ handle: props.handle }}
      to="/$handle/schedule"
    >
      {props.children}
      <ArrowRightIcon
        aria-hidden="true"
        className="size-4 transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

/**
 * A session's start on the studio's clock, and the visitor's own when it
 * reads differently ("18:30 Stockholm · 12:30 your time").
 */
export function SessionClock(props: {
  at: number;
  className: string;
  locale: Locale;
  timeZone: string;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const time = formatTimeIn({ at: props.at, locale, timeZone: props.timeZone });
  const viewer = otherClock({
    at: props.at,
    timeZone: props.timeZone,
    viewerTimeZone: props.viewerTimeZone,
  });
  return (
    <span className="flex flex-col">
      <time
        className={cn("site-numerals", props.className)}
        dateTime={new Date(props.at).toISOString()}
      >
        {time}
      </time>
      {viewer ? (
        <span className="text-xs text-site-muted">
          {m.site_zone_time({ city: zoneCity(props.timeZone), time }, { locale })}
          {" · "}
          {m.site_your_time(
            { time: formatTimeIn({ at: props.at, locale, timeZone: viewer }) },
            { locale },
          )}
        </span>
      ) : null}
    </span>
  );
}

/** The button on a session or course: book, queue, or why not. */
export function BookButton(props: {
  action: BookAction;
  className: string;
  handle: string;
  label: string | null;
  locale: Locale;
  offeringId: string;
  sessionId: string | null;
}) {
  const label = props.label ?? actionLabel(props.action, props.locale);
  if (props.action !== "book" && props.action !== "waitlist") {
    return (
      <span aria-disabled="true" className={cn("site-button", props.className)}>
        {label}
      </span>
    );
  }
  return (
    <Link
      className={cn(props.action === "book" ? "site-button" : "site-ghost", props.className)}
      params={{ handle: props.handle, offeringId: props.offeringId }}
      resetScroll={false}
      search={{ session: props.sessionId ?? undefined }}
      to="/$handle/$offeringId/book"
    >
      {label}
    </Link>
  );
}

function SpotsChip(props: { locale: Locale; session: PublicSession }) {
  const session = props.session;
  const low = session.availability === "open" && session.spotsLeft <= 3;
  return (
    <span
      className="site-chip shrink-0"
      data-tone={session.availability === "open" ? (low ? undefined : "quiet") : "alert"}
    >
      {spotsText({ locale: props.locale, session })}
    </span>
  );
}

/** A bookable session as a card: day, big time, what it is, spots and the button. */
export function SessionCard(props: {
  locale: Locale;
  session: PublicSession;
  studio: PublicStudio;
  today: string;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const session = props.session;
  const action = sessionAction({ session, studio: props.studio });
  return (
    <article className="site-card site-session flex h-full flex-col gap-5 p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="site-label text-site-muted">
            {dayHeading({ date: session.localDate, locale, today: props.today })}
          </span>
          <SessionClock
            at={session.startsAt}
            className="site-display text-[2.6rem] leading-none"
            locale={locale}
            timeZone={session.timeZone}
            viewerTimeZone={props.viewerTimeZone}
          />
        </div>
        <SpotsChip locale={locale} session={session} />
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <Link
          className="text-lg leading-snug font-bold hover:underline hover:underline-offset-4"
          params={{ handle: props.studio.slug, offeringId: session.offeringId }}
          to="/$handle/$offeringId"
        >
          {localizedIn(session.title, locale)}
        </Link>
        <span className="text-sm text-site-muted">
          {minutesText(Math.round((session.endsAt - session.startsAt) / 60_000), locale)}
          {" · "}
          {offeringPrice({ locale, offering: session, studio: props.studio })}
        </span>
      </div>
      <div className="site-stub">
        <BookButton
          action={action}
          className="w-full"
          handle={props.studio.slug}
          label={null}
          locale={locale}
          offeringId={session.offeringId}
          sessionId={session._id}
        />
      </div>
    </article>
  );
}

/**
 * A session as a schedule row: time, title and length, spots, the button.
 * A cancelled one is struck through with the coach's reason.
 */
export function SessionRow(props: {
  locale: Locale;
  session: PublicSession;
  studio: PublicStudio;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const session = props.session;
  const action = sessionAction({ session, studio: props.studio });
  const cancelled = session.availability === "cancelled";
  return (
    <li
      className={cn(
        "grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-4 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:gap-x-6",
        cancelled && "opacity-70",
      )}
    >
      <SessionClock
        at={session.startsAt}
        className={cn("site-display text-2xl leading-none", cancelled && "line-through")}
        locale={locale}
        timeZone={session.timeZone}
        viewerTimeZone={props.viewerTimeZone}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <Link
          className={cn(
            "truncate font-bold hover:underline hover:underline-offset-4",
            cancelled && "line-through",
          )}
          params={{ handle: props.studio.slug, offeringId: session.offeringId }}
          to="/$handle/$offeringId"
        >
          {localizedIn(session.title, locale)}
        </Link>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-site-muted">
          <span>
            {minutesText(Math.round((session.endsAt - session.startsAt) / 60_000), locale)}
          </span>
          <SpotsChip locale={locale} session={session} />
          {session.availability === "full" && session.waitlistCount > 0 ? (
            <span>{m.site_waitlist_count({ count: session.waitlistCount }, { locale })}</span>
          ) : null}
          {cancelled && session.cancelReason ? (
            <span className="italic">{session.cancelReason}</span>
          ) : null}
        </span>
      </div>
      {cancelled || session.availability === "started" ? null : session.kind === "course" ? (
        <Link
          className="site-ghost col-span-2 min-h-10 px-5 text-sm sm:col-span-1"
          params={{ handle: props.studio.slug, offeringId: session.offeringId }}
          to="/$handle/$offeringId"
        >
          {m.site_course_session({}, { locale })}
        </Link>
      ) : (
        <BookButton
          action={action}
          className="col-span-2 min-h-10 px-5 text-sm sm:col-span-1"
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

/** An offering as a card that opens its page: kind, title, when, price. */
export function OfferingCard(props: {
  locale: Locale;
  offering: PublicOffering;
  studio: PublicStudio;
}) {
  const locale = props.locale;
  const offering = props.offering;
  const when = offeringWhen({ locale, offering, timeZone: props.studio.timeZone });
  return (
    <Link
      className="site-card site-offering group flex h-full flex-col gap-4 p-6"
      params={{ handle: props.studio.slug, offeringId: offering._id }}
      to="/$handle/$offeringId"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="site-label text-site-accent-ink">{kindName(offering.kind, locale)}</span>
        <span aria-hidden="true" className="text-site-muted">
          {"·"}
        </span>
        <span className="site-label text-site-muted">{levelName(offering.level, locale)}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <h3 className="site-display text-[1.65rem] leading-tight">
          {localizedIn(offering.title, locale)}
        </h3>
        <p className="text-[0.95rem] leading-relaxed text-site-muted">
          {localizedIn(offering.summary, locale)}
        </p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-site-line pt-4 text-sm">
        <span className="flex flex-col gap-0.5">
          {when ? <span className="font-semibold">{when}</span> : null}
          <span className="text-site-muted">
            {minutesText(offering.durationMinutes, locale)}
            {" · "}
            {offeringPrice({ locale, offering, studio: props.studio })}
          </span>
        </span>
        <ArrowUpRightIcon
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      </div>
    </Link>
  );
}
