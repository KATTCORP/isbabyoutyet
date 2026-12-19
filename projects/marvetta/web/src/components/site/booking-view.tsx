import { Link } from "@tanstack/react-router";
import type { BookingView } from "@marvetta/backend/convex/booking";
import { DialogContent } from "@workspace/ui-patterns/overlays";
import { Dialog, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
import { cn } from "cn";
import {
  ArrowLeftIcon,
  CalendarPlusIcon,
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  InfoIcon,
  MapPinIcon,
  PartyPopperIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { Form, SiteSubmitButton, useZodForm } from "@/components/Form";
import { kindName, studioMoney } from "@/components/site/site-text";
import { SessionClock } from "@/components/site/site-ui";
import { bookingEvents, googleCalendarUrl, mapUrl } from "@/lib/booking-calendar";
import { formatLocalDateIn, formatTimeIn, localizedIn } from "@/lib/format";
import type { OverlayControl } from "@/lib/overlay-nav";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Whether every seat of the order has been given up. */
function isCancelledBooking(view: BookingView): boolean {
  return view.sessions.every((session) => session.bookingStatus === "cancelled");
}

function paymentLine(view: BookingView, locale: Locale): string {
  // In the currency it was paid in, even if the studio has changed since.
  const amount = studioMoney({ locale, ore: view.order.totalOre, studio: view.order });
  if (view.order.paidAt === null) {
    return m.site_booking_pay_on_site({ amount }, { locale });
  }
  switch (view.order.paymentMethod) {
    case "card": {
      return m.site_booking_paid_card({ amount }, { locale });
    }
    case "swish": {
      return m.site_booking_paid_swish({ amount }, { locale });
    }
    case "on_site": {
      return m.site_booking_paid_on_site({ amount }, { locale });
    }
  }
}

/** "until Wednesday 16 December 18:30", on the studio's clock. */
function deadline(opts: { at: number; locale: Locale; timeZone: string }): string {
  return new Intl.DateTimeFormat(opts.locale, {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "long",
    timeZone: opts.timeZone,
    weekday: "long",
  }).format(opts.at);
}

/**
 * The booking link (`/{slug}/booking/{token}`): the confirmation right
 * after booking (`fresh`), and from then on the client's page to see the
 * booking, add it to a calendar, and cancel it inside the window. It says
 * plainly what cancelling gives back.
 *
 * @internal
 */
export function BookingLinkView(props: {
  calendarHref: string;
  children: ReactNode;
  fresh: boolean;
  link: string;
  locale: Locale;
  onCopyLink: () => void;
  view: BookingView;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const view = props.view;
  const studio = view.studio;
  const cancelled = isCancelledBooking(view);
  const events = bookingEvents(view, locale);
  const live = view.sessions.filter((session) => session.bookingStatus !== "cancelled");
  const location = view.sessions[0]?.location ?? studio.location;
  const directions = location ? localizedIn(location.directions, locale) : "";
  const course = view.offering.kind === "course";
  const first = live[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pt-8 pb-20 sm:px-8 sm:pt-12">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold text-site-muted transition-colors hover:text-site-ink"
        params={{ handle: studio.slug }}
        to="/$handle"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        {m.site_booking_more({ studio: studio.name }, { locale })}
      </Link>

      {studio.demo ? (
        <p
          className="mt-6 flex items-start gap-2 rounded-[var(--site-radius-sm)] bg-site-accent-soft px-4 py-3 text-sm"
          role="note"
        >
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-site-accent-ink" />
          {m.site_booking_demo_note({}, { locale })}
        </p>
      ) : null}

      <header className="site-card site-ticket site-rise mt-8 overflow-hidden">
        <div className="relative flex flex-col gap-4 p-6 sm:p-8">
          {props.fresh && !cancelled ? (
            <span className="site-stamp" data-fresh="">
              <PartyPopperIcon aria-hidden="true" className="mr-2 size-4" />
              {m.site_booking_new_title({}, { locale })}
            </span>
          ) : (
            <span className="site-label text-site-accent-ink">
              {cancelled
                ? m.site_booking_cancelled_title({}, { locale })
                : m.site_booking_title({}, { locale })}
            </span>
          )}
          <h1
            className={cn(
              "site-display text-[clamp(2.4rem,6vw,4rem)]",
              cancelled && "line-through decoration-2 opacity-70",
            )}
          >
            {localizedIn(view.offering.title, locale)}
          </h1>
          <p className="text-lg text-site-muted">
            {cancelled
              ? m.site_booking_cancelled_body({}, { locale })
              : props.fresh
                ? m.site_booking_new_body({ name: view.customer.name }, { locale })
                : m.site_booking_hello({ name: view.customer.name }, { locale })}
          </p>
        </div>
        {first ? (
          <div className="site-ticket-stub px-6 py-5 text-center">
            <span className="site-label text-site-muted">
              {m.site_booking_ticket({}, { locale })}
            </span>
            <span className="site-display text-3xl">
              {formatLocalDateIn({ date: first.localDate, locale, style: "short" })}
            </span>
            <span className="site-numerals font-semibold">
              {formatTimeIn({ at: first.startsAt, locale, timeZone: first.timeZone })}
            </span>
          </div>
        ) : null}
      </header>

      <div className="mt-10 flex flex-col gap-5">
        <Panel
          title={
            course ? m.site_booking_dates({}, { locale }) : m.site_booking_when({}, { locale })
          }
        >
          <ol className="flex flex-col divide-y divide-site-line">
            {view.sessions.map((session, index) => {
              const off = session.bookingStatus === "cancelled";
              const event = events[index];
              return (
                <li
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3"
                  key={session.bookingId}
                >
                  <span className={cn("w-44 font-semibold", off && "text-site-muted line-through")}>
                    {formatLocalDateIn({ date: session.localDate, locale, style: "long" })}
                  </span>
                  <SessionClock
                    at={session.startsAt}
                    className={cn("font-semibold", off && "text-site-muted line-through")}
                    locale={locale}
                    timeZone={session.timeZone}
                    viewerTimeZone={props.viewerTimeZone}
                  />
                  {session.sessionStatus === "cancelled" ? (
                    <span className="text-sm text-site-muted">
                      {m.site_booking_session_cancelled({ studio: studio.name }, { locale })}
                      {session.cancelReason ? `: ${session.cancelReason}` : null}
                    </span>
                  ) : null}
                  {event && !off ? (
                    <a
                      aria-label={m.site_booking_google_session(
                        {
                          date: formatLocalDateIn({
                            date: session.localDate,
                            locale,
                            style: "short",
                          }),
                        },
                        { locale },
                      )}
                      className="ml-auto text-sm font-semibold text-site-accent-ink underline-offset-4 hover:underline"
                      href={googleCalendarUrl(event)}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {m.site_booking_google({}, { locale })}
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {live.length > 0 ? (
            <div className="mt-4 flex flex-col items-start gap-1.5 border-t border-site-line pt-5">
              <a className="site-button" download href={props.calendarHref}>
                <CalendarPlusIcon aria-hidden="true" className="size-4" />
                {live.length > 1
                  ? m.site_booking_add_calendar_all({ count: live.length }, { locale })
                  : m.site_booking_add_calendar({}, { locale })}
              </a>
              <span className="text-xs text-site-muted">
                {m.site_booking_ics_hint({}, { locale })}
              </span>
            </div>
          ) : null}
        </Panel>

        {location ? (
          <Panel title={m.site_booking_where({}, { locale })}>
            <div className="flex items-start gap-3">
              <MapPinIcon
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-site-accent-ink"
              />
              <div className="flex flex-col gap-2">
                <address className="flex flex-col not-italic">
                  <span className="font-semibold">{location.venueName}</span>
                  <span>
                    {location.street}
                    {", "}
                    {[location.postcode, location.city].filter(Boolean).join(" ")}
                  </span>
                </address>
                {directions ? (
                  <p className="text-sm leading-relaxed text-site-muted">{directions}</p>
                ) : null}
                <a
                  className="text-sm font-semibold text-site-accent-ink underline-offset-4 hover:underline"
                  href={mapUrl(location)}
                  rel="noreferrer"
                  target="_blank"
                >
                  {m.site_visit_map({}, { locale })}
                </a>
              </div>
            </div>
          </Panel>
        ) : null}

        <Panel title={m.site_booking_payment({}, { locale })}>
          <p className="font-semibold">{paymentLine(view, locale)}</p>
          {view.order.refundedOre > 0 ? (
            <p className="mt-1 text-sm text-site-muted">
              {m.site_booking_refunded(
                {
                  amount: studioMoney({ locale, ore: view.order.refundedOre, studio: view.order }),
                },
                { locale },
              )}
            </p>
          ) : null}
          <p className="mt-1 text-sm text-site-muted">
            {kindName(view.offering.kind, locale)}
            {" · "}
            {view.customer.email}
          </p>
        </Panel>

        {cancelled ? null : (
          <Panel title={m.site_booking_cancel_title({}, { locale })}>
            <CancelSection locale={locale} view={view} />
          </Panel>
        )}

        <Panel title={m.site_booking_link_title({}, { locale })}>
          <p className="text-sm leading-relaxed text-site-muted">
            {m.site_booking_link_body({}, { locale })}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-[var(--site-radius-sm)] bg-site-sunken px-3 py-2.5 text-xs">
              {props.link}
            </code>
            <button
              className="site-ghost min-h-10 px-4 text-sm"
              onClick={props.onCopyLink}
              type="button"
            >
              <CopyIcon aria-hidden="true" className="size-4" />
              {m.site_booking_copy({}, { locale })}
            </button>
          </div>
        </Panel>
      </div>
      {props.children}
    </div>
  );
}

function Panel(props: { children: ReactNode; title: string }) {
  return (
    <section className="site-card p-5 sm:p-6">
      <h2 className="site-label mb-4 text-site-muted">{props.title}</h2>
      {props.children}
    </section>
  );
}

/** The refund rule in words, where this booking stands, and the button while it may go. */
function CancelSection(props: { locale: Locale; view: BookingView }) {
  const locale = props.locale;
  const view = props.view;
  const studio = view.studio;
  const hours = studio.cancellationWindowHours;
  const cancellation = view.cancellation;
  const until =
    cancellation.until === null
      ? ""
      : deadline({ at: cancellation.until, locale, timeZone: studio.timeZone });
  const state = {
    allowed: m.site_booking_cancel_until({ date: until }, { locale }),
    courseStarted: m.site_booking_cancel_started({}, { locale }),
    nothingToCancel: m.site_booking_cancel_nothing({}, { locale }),
    windowPassed: m.site_booking_cancel_closed({ date: until }, { locale }),
  } satisfies Record<BookingView["cancellation"]["state"], string>;
  return (
    <div className="flex flex-col gap-3">
      <p className="leading-relaxed">
        {view.offering.kind === "course"
          ? m.site_booking_cancel_rule_course({ hours, studio: studio.name }, { locale })
          : m.site_booking_cancel_rule({ hours, studio: studio.name }, { locale })}
      </p>
      <p className="flex items-center gap-2 text-sm font-semibold">
        {cancellation.state === "allowed" ? (
          <CheckIcon aria-hidden="true" className="size-4 text-site-accent-ink" />
        ) : (
          <CircleAlertIcon aria-hidden="true" className="size-4 text-site-muted" />
        )}
        {state[cancellation.state]}
      </p>
      {cancellation.state === "allowed" ? (
        <Link
          className="site-ghost mt-1 self-start"
          params={{ handle: studio.slug, token: view.token }}
          resetScroll={false}
          to="/$handle/booking/$token/cancel"
        >
          {m.site_booking_cancel_button({}, { locale })}
        </Link>
      ) : null}
    </div>
  );
}

/** What cancelling can run into, explained in the dialog (`?problem=`). */
export const CANCEL_PROBLEMS = ["CANCELLATION_WINDOW_PASSED", "NOT_BOOKABLE"] as const;
export type CancelProblem = (typeof CANCEL_PROBLEMS)[number];

/**
 * "Cancel this booking?": what comes back (or that nothing was paid), how
 * many sessions go with a course, and the confirm button.
 *
 * @internal
 */
export function CancelBookingDialogView(props: {
  locale: Locale;
  onConfirm: () => Promise<void>;
  overlay: OverlayControl;
  problem: CancelProblem | null;
  view: BookingView;
}) {
  const locale = props.locale;
  const view = props.view;
  const studio = view.studio;
  const form = useZodForm({ defaultValues: {}, schema: z.object({}) });
  const paidOre = view.order.paidAt === null ? 0 : view.order.totalOre - view.order.refundedOre;
  const seats = view.sessions.filter((session) => session.bookingStatus !== "cancelled").length;
  return (
    <Dialog {...props.overlay.rootProps}>
      <DialogContent
        className="gap-5 rounded-[var(--site-radius)] p-6 sm:max-w-md"
        closeLabel={m.site_close({}, { locale })}
      >
        <DialogTitle className="site-display text-2xl">
          {props.problem
            ? m.site_problem_window_title({}, { locale })
            : m.site_cancel_title({}, { locale })}
        </DialogTitle>
        <DialogDescription
          className="flex flex-col gap-2 text-[0.95rem] leading-relaxed text-site-muted"
          render={<div />}
        >
          {props.problem ? (
            <p>
              {m.site_problem_window_body(
                { hours: studio.cancellationWindowHours, studio: studio.name },
                { locale },
              )}
            </p>
          ) : (
            <>
              <p className="font-semibold text-site-ink">
                {localizedIn(view.offering.title, locale)}
              </p>
              {view.offering.kind === "course" && seats > 1 ? (
                <p>{m.site_cancel_course({ count: seats }, { locale })}</p>
              ) : null}
              <p>
                {paidOre > 0
                  ? m.site_cancel_paid(
                      { amount: studioMoney({ locale, ore: paidOre, studio: view.order }) },
                      { locale },
                    )
                  : m.site_cancel_unpaid({}, { locale })}
              </p>
            </>
          )}
        </DialogDescription>
        {props.problem ? (
          <button className="site-button w-full" onClick={props.overlay.close} type="button">
            {m.site_close({}, { locale })}
          </button>
        ) : (
          <Form form={form} handleSubmit={props.onConfirm}>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button className="site-ghost" onClick={props.overlay.close} type="button">
                {m.site_cancel_keep({}, { locale })}
              </button>
              <SiteSubmitButton className="min-h-11" tone="danger">
                {m.site_cancel_confirm({}, { locale })}
              </SiteSubmitButton>
            </div>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
