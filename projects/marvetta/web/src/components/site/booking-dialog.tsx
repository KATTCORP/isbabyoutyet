import { Link } from "@tanstack/react-router";
import type {
  CourseBooking,
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import type { StudioErrorCode } from "@marvetta/backend/src/errors";
import { DialogContent } from "@workspace/ui-patterns/overlays";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Dialog, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  Clock3Icon,
  HourglassIcon,
  SparklesIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { Form, SiteSubmitButton, useZodForm } from "@/components/Form";
import { studioMoney } from "@/components/site/site-text";
import { formatLocalDateIn, formatTimeIn, localizedIn } from "@/lib/format";
import type { OverlayControl } from "@/lib/overlay-nav";
import { courseAction, isLateBooking, sessionAction } from "@/lib/studio-site";
import type { BookAction } from "@/lib/studio-site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Backend refusals the booking step explains in place (`?problem=`). */
export const BOOKING_PROBLEMS = [
  "ALREADY_BOOKED",
  "ALREADY_ON_WAITLIST",
  "BOOKING_PAUSED",
  "COURSE_STARTED",
  "DEMO_LIMIT_REACHED",
  "NOT_BOOKABLE",
  "NOT_FOUND",
  "SESSION_FULL",
  "SPOTS_LEFT",
] as const satisfies ReadonlyArray<StudioErrorCode>;
export type BookingProblem = (typeof BOOKING_PROBLEMS)[number];

/** What is being booked: one session, or a whole course. */
export type BookingTarget =
  | { kind: "session"; session: PublicSession }
  | { course: CourseBooking; kind: "course"; sessions: ReadonlyArray<PublicSession> };

/** The booking form's answers; the page's language goes with them. */
export type BookingDetails = { email: string; marketingConsent: boolean; name: string };

function detailsSchema(locale: Locale) {
  return z.object({
    email: z.email({ error: m.site_book_validation_email({}, { locale }) }),
    marketingConsent: z.boolean(),
    name: z
      .string()
      .trim()
      .min(1, { error: m.site_book_validation_name({}, { locale }) })
      .max(100),
  });
}

/**
 * The booking step, over the offering's page: what you're booking, then
 * name, email and an unticked marketing box, and one button. A full
 * session or course turns it into the waiting list. After a refusal it
 * explains what happened (`problem`), and after queueing it shows your
 * place (`place`). A paused studio says so instead of asking anything.
 *
 * @internal
 */
export function BookingDialogView(props: {
  locale: Locale;
  /** The minute the page loaded: whether booking now is already too late to cancel. */
  now: number;
  offering: PublicOffering;
  /** Only ever called with a target: the form shows only for one that can be booked or queued. */
  onSubmit: (submitted: { details: BookingDetails; target: BookingTarget }) => Promise<void>;
  overlay: OverlayControl;
  place: number | null;
  problem: BookingProblem | null;
  studio: PublicStudio;
  /** Null: the session isn't this offering's, or is gone. */
  target: BookingTarget | null;
}) {
  const locale = props.locale;
  const action = targetAction({ studio: props.studio, target: props.target });

  return (
    <Dialog {...props.overlay.rootProps}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-[var(--site-radius)] p-0 sm:max-w-md"
        closeLabel={m.site_close({}, { locale })}
      >
        <BookingStepTop
          description={
            <DialogDescription className={SUMMARY_CLASS} render={<div />}>
              {props.target ? (
                <TargetSummary
                  locale={locale}
                  offering={props.offering}
                  studio={props.studio}
                  target={props.target}
                />
              ) : null}
            </DialogDescription>
          }
          eyebrow={bookingEyebrow({
            locale,
            queued: props.place !== null || action === "waitlist",
            target: props.target,
          })}
          title={
            <DialogTitle className={TITLE_CLASS}>
              {localizedIn(props.offering.title, locale)}
            </DialogTitle>
          }
        />
        <div className="px-6 pt-5 pb-6">
          <Body {...props} action={action} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The booking step for a bookable target as a static panel instead of a
 * dialog: the marketing site shows it, with the same form, in its product
 * shots.
 */
export function BookingStepPreview(props: {
  locale: Locale;
  offering: PublicOffering;
  studio: PublicStudio;
  target: BookingTarget;
}) {
  const locale = props.locale;
  const action = targetAction({ studio: props.studio, target: props.target });
  return (
    <div className="flex flex-col overflow-hidden bg-site-surface text-site-ink">
      <BookingStepTop
        description={
          <div className={SUMMARY_CLASS}>
            <TargetSummary
              locale={locale}
              offering={props.offering}
              studio={props.studio}
              target={props.target}
            />
          </div>
        }
        eyebrow={bookingEyebrow({ locale, queued: action === "waitlist", target: props.target })}
        title={<h3 className={TITLE_CLASS}>{localizedIn(props.offering.title, locale)}</h3>}
      />
      <div className="px-6 pt-5 pb-6">
        <DetailsForm
          late={false}
          locale={locale}
          offering={props.offering}
          onSubmit={async () => {}}
          studio={props.studio}
          target={props.target}
          waitlist={action === "waitlist"}
        />
      </div>
    </div>
  );
}

const TITLE_CLASS = "site-display text-3xl leading-tight";
const SUMMARY_CLASS = "flex flex-col gap-1 text-sm text-site-ink";

function targetAction(opts: { studio: PublicStudio; target: BookingTarget | null }): BookAction {
  const target = opts.target;
  if (target === null) {
    return "closed";
  }
  return target.kind === "course"
    ? courseAction({ course: target.course, studio: opts.studio })
    : sessionAction({ session: target.session, studio: opts.studio });
}

function bookingEyebrow(opts: {
  locale: Locale;
  queued: boolean;
  target: BookingTarget | null;
}): string {
  const locale = opts.locale;
  if (opts.queued) {
    return m.site_book_eyebrow_waitlist({}, { locale });
  }
  return opts.target?.kind === "course"
    ? m.site_book_eyebrow_course({}, { locale })
    : m.site_book_eyebrow_session({}, { locale });
}

/** The step's tinted top: what kind of booking, the offering's title, and when. */
function BookingStepTop(props: { description: ReactNode; eyebrow: string; title: ReactNode }) {
  return (
    <div className="site-step-top flex flex-col gap-3 px-6 pt-7 pb-6">
      <span className="site-label text-site-accent-ink">{props.eyebrow}</span>
      {props.title}
      {props.description}
    </div>
  );
}

type DialogProps = Parameters<typeof BookingDialogView>[0];

function Body(props: DialogProps & { action: BookAction }) {
  const locale = props.locale;
  const studio = props.studio;
  if (props.place !== null) {
    return (
      <Outcome
        icon={<CheckCircle2Icon aria-hidden="true" className="size-6 text-site-accent-ink" />}
        locale={locale}
        overlay={props.overlay}
        title={m.site_waitlisted_title({}, { locale })}
      >
        <p>{m.site_waitlisted_place({ place: props.place }, { locale })}</p>
        <p>{m.site_waitlisted_body({ studio: studio.name }, { locale })}</p>
        {studio.demo ? <p>{m.site_book_demo_notice({}, { locale })}</p> : null}
      </Outcome>
    );
  }
  if (props.problem) {
    return <ProblemPanel {...props} problem={props.problem} />;
  }
  if (props.action === "paused") {
    return (
      <Outcome
        icon={<Clock3Icon aria-hidden="true" className="size-6 text-site-accent-ink" />}
        locale={locale}
        overlay={props.overlay}
        title={m.site_problem_paused_title({}, { locale })}
      >
        <p>{m.site_book_paused_body({ studio: studio.name }, { locale })}</p>
      </Outcome>
    );
  }
  if (props.target === null || (props.action !== "book" && props.action !== "waitlist")) {
    return (
      <Outcome
        icon={<CircleAlertIcon aria-hidden="true" className="size-6 text-site-accent-ink" />}
        locale={locale}
        overlay={props.overlay}
        title={m.site_problem_gone_title({}, { locale })}
      >
        <p>{m.site_problem_gone_body({}, { locale })}</p>
      </Outcome>
    );
  }
  const waitlist = props.action === "waitlist";
  return (
    <DetailsForm
      {...props}
      late={!waitlist && lateBooking({ now: props.now, studio, target: props.target })}
      target={props.target}
      waitlist={waitlist}
    />
  );
}

/** Whether the target's first session is already inside the cancellation window. */
function lateBooking(opts: { now: number; studio: PublicStudio; target: BookingTarget }): boolean {
  const target = opts.target;
  const first =
    target.kind === "session"
      ? target.session
      : target.sessions.find((session) => session.availability !== "cancelled");
  return first
    ? isLateBooking({
        firstStartsAt: first.startsAt,
        now: opts.now,
        windowHours: opts.studio.cancellationWindowHours,
      })
    : false;
}

/** The theme's shape on the app's inputs: its corner radius, border weight and surface. */
const SITE_INPUT_CLASS =
  "h-11 rounded-[var(--site-radius-sm)] border-[length:var(--site-field-border)] bg-site-surface text-base";

function DetailsForm(props: {
  /** Booking now lands inside the cancellation window: say so before the button. */
  late: boolean;
  locale: Locale;
  offering: PublicOffering;
  onSubmit: DialogProps["onSubmit"];
  studio: PublicStudio;
  target: BookingTarget;
  waitlist: boolean;
}) {
  const locale = props.locale;
  const studio = props.studio;
  const form = useZodForm({
    defaultValues: { email: "", marketingConsent: false, name: "" },
    schema: detailsSchema(locale),
  });
  const price = studioMoney({ locale, ore: props.offering.priceOre, studio });
  return (
    <Form
      form={form}
      handleSubmit={async (details) => {
        await props.onSubmit({ details, target: props.target });
      }}
    >
      <div className="flex flex-col gap-4">
        {studio.demo ? (
          <p className="flex items-start gap-2 rounded-[var(--site-radius-sm)] bg-site-sunken px-3 py-2.5 text-sm">
            <SparklesIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-site-accent-ink"
            />
            {m.site_book_demo_notice({}, { locale })}
          </p>
        ) : null}
        <FormField
          control={form.control}
          name="name"
          render={(field) => (
            <FormItem>
              <FormLabel>{m.site_book_name({}, { locale })}</FormLabel>
              <FormControl>
                <Input autoComplete="name" className={SITE_INPUT_CLASS} {...field.field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={(field) => (
            <FormItem>
              <FormLabel>{m.site_book_email({}, { locale })}</FormLabel>
              <FormControl>
                <Input
                  autoComplete="email"
                  className={SITE_INPUT_CLASS}
                  inputMode="email"
                  type="email"
                  {...field.field}
                />
              </FormControl>
              <FormDescription>
                {studio.demo
                  ? m.site_book_email_hint_demo({}, { locale })
                  : m.site_book_email_hint({}, { locale })}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="marketingConsent"
          render={(field) => (
            <FormItem className="flex flex-row items-start gap-3">
              <FormControl>
                <Checkbox
                  checked={field.field.value}
                  className="mt-0.5 size-[1.125rem] rounded-[min(var(--site-radius-sm),0.3rem)] border-[length:var(--site-field-border)] bg-site-surface"
                  onCheckedChange={(checked) => {
                    field.field.onChange(checked);
                  }}
                />
              </FormControl>
              <FormLabel className="text-sm leading-snug font-normal">
                {m.site_book_consent({ studio: studio.name }, { locale })}
              </FormLabel>
            </FormItem>
          )}
        />
        {props.late ? (
          <p
            className="flex items-start gap-2 rounded-[var(--site-radius-sm)] border-[length:var(--site-border)] border-site-line bg-site-sunken px-3 py-2.5 text-sm"
            data-testid="late-booking"
          >
            <HourglassIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-site-accent-ink"
            />
            <span>
              <strong className="font-semibold">{m.site_book_late_title({}, { locale })}</strong>{" "}
              {m.site_book_late_body(
                { hours: studio.cancellationWindowHours, studio: studio.name },
                { locale },
              )}
            </span>
          </p>
        ) : null}
        <SiteSubmitButton className="mt-2 min-h-12 w-full text-base" tone="accent">
          {props.waitlist
            ? m.site_book_submit_waitlist({}, { locale })
            : m.site_book_submit({ price }, { locale })}
        </SiteSubmitButton>
        <p className="text-center text-xs leading-relaxed text-site-muted">
          {props.waitlist
            ? m.site_book_waitlist_note({ studio: studio.name }, { locale })
            : props.late
              ? m.site_book_pay_note_late({}, { locale })
              : m.site_book_pay_note({ hours: studio.cancellationWindowHours }, { locale })}
        </p>
      </div>
    </Form>
  );
}

/** When and what: "Thursday 17 December · 18:00 · 200 kr", or a course's dates. */
function TargetSummary(props: {
  locale: Locale;
  offering: PublicOffering;
  studio: PublicStudio;
  target: BookingTarget;
}) {
  const locale = props.locale;
  const price = studioMoney({ locale, ore: props.offering.priceOre, studio: props.studio });
  if (props.target.kind === "session") {
    const session = props.target.session;
    return (
      <span className="site-numerals font-semibold">
        {formatLocalDateIn({ date: session.localDate, locale, style: "long" })}
        {" · "}
        {formatTimeIn({ at: session.startsAt, locale, timeZone: session.timeZone })}
        {" · "}
        {price}
      </span>
    );
  }
  const scheduled = props.target.sessions.filter((session) => session.availability !== "cancelled");
  const first = scheduled[0];
  const last = scheduled.at(-1);
  return (
    <>
      {first && last ? (
        <span className="site-numerals font-semibold">
          {m.site_book_course_sessions(
            {
              count: scheduled.length,
              first: formatLocalDateIn({ date: first.localDate, locale, style: "short" }),
              last: formatLocalDateIn({ date: last.localDate, locale, style: "short" }),
            },
            { locale },
          )}
          {" · "}
          {price}
        </span>
      ) : null}
    </>
  );
}

/** A finished or refused step: an icon, what happened, and a way on. */
function Outcome(props: {
  children: ReactNode;
  icon: ReactNode;
  locale: Locale;
  overlay: OverlayControl;
  title: string;
}) {
  return (
    <div className="flex flex-col gap-4" role="status">
      <div className="flex items-center gap-3">
        {props.icon}
        <h3 className="site-display text-xl">{props.title}</h3>
      </div>
      <div className="flex flex-col gap-2 text-[0.95rem] leading-relaxed text-site-muted">
        {props.children}
      </div>
      <button className="site-button mt-2 w-full" onClick={props.overlay.close} type="button">
        {m.site_done({}, { locale: props.locale })}
      </button>
    </div>
  );
}

/** A refusal from the backend, in words, with the obvious next step when there is one. */
function ProblemPanel(props: DialogProps & { problem: BookingProblem }) {
  const locale = props.locale;
  const studio = props.studio.name;
  const copy = {
    ALREADY_BOOKED: [m.site_problem_booked_title, m.site_problem_booked_body],
    ALREADY_ON_WAITLIST: [m.site_problem_queued_title, m.site_waitlisted_body],
    BOOKING_PAUSED: [m.site_problem_paused_title, m.site_book_paused_body],
    COURSE_STARTED: [m.site_problem_started_title, m.site_problem_started_body],
    DEMO_LIMIT_REACHED: [m.site_problem_demo_limit_title, m.site_problem_demo_limit_body],
    NOT_BOOKABLE: [m.site_problem_gone_title, m.site_problem_gone_body],
    NOT_FOUND: [m.site_problem_gone_title, m.site_problem_gone_body],
    SESSION_FULL: [m.site_problem_full_title, m.site_problem_full_body],
    SPOTS_LEFT: [m.site_problem_spots_title, m.site_problem_spots_body],
  } satisfies Record<
    BookingProblem,
    readonly [
      (inputs: Record<string, never>, options: { locale: Locale }) => string,
      (inputs: { studio: string }, options: { locale: Locale }) => string,
    ]
  >;
  const [title, body] = copy[props.problem];
  const retry = props.problem === "SESSION_FULL" || props.problem === "SPOTS_LEFT";
  return (
    <div className="flex flex-col gap-4" role="alert">
      <div className="flex items-center gap-3">
        <CircleAlertIcon aria-hidden="true" className="size-6 text-site-accent-ink" />
        <h3 className="site-display text-xl">{title({}, { locale })}</h3>
      </div>
      <p className="text-[0.95rem] leading-relaxed text-site-muted">
        {body({ studio }, { locale })}
      </p>
      {retry ? (
        <Link
          className="site-button mt-2 w-full"
          replace
          resetScroll={false}
          search={(previous) => ({ ...previous, problem: undefined })}
          to="."
        >
          {props.problem === "SESSION_FULL"
            ? m.site_join_waitlist({}, { locale })
            : m.site_book({}, { locale })}
        </Link>
      ) : (
        <button className="site-button mt-2 w-full" onClick={props.overlay.close} type="button">
          {m.site_close({}, { locale })}
        </button>
      )}
    </div>
  );
}
