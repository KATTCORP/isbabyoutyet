import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import type { CourseFields } from "@strongbysofie/backend/src/courseRules";
import {
  CANCEL_MESSAGE_MAX_LENGTH,
  CANCEL_REASON_MAX_LENGTH,
  classDates,
} from "@strongbysofie/backend/src/courses";
import type { CourseSession } from "@strongbysofie/backend/src/courses";
import { isEmailProblem } from "@strongbysofie/backend/src/emailDeliveries";
import { stockholmDateTime } from "@strongbysofie/backend/src/timeZone";
// oxlint-disable-next-line workspace/no-raf-query-waterfall -- the preview's input is typed in the sheet; no loader knows it (EmailPreview)
import { useQuery, waterfallHandle } from "@raf-query/react";
import { Link } from "@tanstack/react-router";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "@workspace/ui/lib/utils";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { Suspense, use, useTransition } from "react";
import type { CSSProperties } from "react";
import { useFormState, useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { emailStatusLabel, momentLabel } from "@/lib/admin-bookings";
import { classLabel, localized, priceLabel } from "@/lib/course-format";
import type { ClassCancelledEmailQuery } from "@/lib/email-previews";
import { siteOrigin } from "@/lib/site-url";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** What `classCancellations.listForCourse` answers for an admin. */
export type CourseClassesData = NonNullable<
  FunctionReturnType<typeof api.classCancellations.listForCourse>
>;

type ClassBooking = CourseClassesData["bookings"][number];
type Cancellation = CourseClassesData["cancellations"][number];
type CancellationEmail = Cancellation["emails"][number];

/** The course whose classes the page lists. */
export type ClassesCourse = Pick<
  CourseFields,
  "sessions" | "slug" | "startDate" | "status" | "title" | "venue" | "weeks"
> & {
  readonly _id: Id<"courses">;
};

/** What `classCancellations.cancel` takes. */
type CancelClassArgs = FunctionArgs<typeof api.classCancellations.cancel>;

/** What `classCancellations.undo` answered. */
type UndoOutcome = FunctionReturnType<typeof api.classCancellations.undo>["outcome"];

/** Writes the email about a class being cancelled, as the backend would send it. */

/** What Sofie can do on the page, and when it is now. */
export type ClassActions = {
  /** When the page loaded (ms): how far into its undo window a cancellation from before then is. */
  readonly loadedAt: number;
  /** `YYYY-MM-DDTHH:MM` in Stockholm: a class that has started can't be cancelled. */
  readonly now: string;
  /** `classCancellations.cancel`; throws a message she can read. */
  readonly onCancel: (args: CancelClassArgs) => Promise<{ alreadyCancelled: boolean }>;
  /** `bookings.retryEmail`. */
  readonly onRetryEmail: (id: Id<"bookingEmails">) => Promise<void>;
  /** `classCancellations.undo`, while a cancellation is pending. */
  readonly onUndo: (id: Id<"classCancellations">) => Promise<UndoOutcome>;
  /** The cancel form's email preview (`classCancelledEmailQueryOf`). */
  readonly previewQuery: ClassCancelledEmailQuery;
};

/** One class: a session day on one of its dates. */
type CourseClass = {
  readonly cancellation: Cancellation | undefined;
  readonly date: string;
  readonly session: CourseSession;
};

/** "Betald 1 650 kr" or "Inte betald": what Sofie needs to decide about a refund. */
function paymentLabel(booking: ClassBooking, locale: Locale) {
  return booking.status === "paid"
    ? m.admin_class_paid({ amount: priceLabel(booking.amountSek, locale) })
    : m.admin_class_unpaid();
}

const cancelSchema = z.object({
  emailParticipants: z.boolean(),
  message: z
    .string()
    .max(
      CANCEL_MESSAGE_MAX_LENGTH,
      m.admin_class_cancel_message_too_long({ max: CANCEL_MESSAGE_MAX_LENGTH }),
    ),
  reason: z
    .string()
    .trim()
    .min(1, m.admin_class_cancel_reason_missing())
    .max(
      CANCEL_REASON_MAX_LENGTH,
      m.admin_class_cancel_reason_too_long({ max: CANCEL_REASON_MAX_LENGTH }),
    ),
});

type CancelValues = z.input<typeof cancelSchema>;

/** The class the cancel form is about, with who is booked on it and the page's language. */
type CancelContext = {
  readonly booked: ReadonlyArray<ClassBooking>;
  /** The course's classes cancelled for good: the email says the rest goes ahead only if some does. */
  readonly cancelledClasses: ReadonlyArray<{ readonly date: string; readonly sessionId: string }>;
  readonly cls: CourseClass;
  readonly course: ClassesCourse;
  readonly locale: Locale;
};

/**
 * The email as the first person booked would get it (or a made-up Anna in
 * the page's language, with nobody booked), with what the form says now:
 * raf-query's way for an input typed while rendering (`waterfallHandle`),
 * and while a new one is written the last one stays
 * (`whilePending: "previous"`). One that
 * can't be written hides the preview; the form works without it.
 */
function EmailPreview(props: {
  context: CancelContext;
  control: Control<CancelValues>;
  query: ClassCancelledEmailQuery;
  /** `YYYY-MM-DD` in Stockholm: what is still to come. */
  today: string;
}) {
  const [reason, typed] = useWatch({ control: props.control, name: ["reason", "message"] });
  const { booked, cls, course, locale } = props.context;
  const first = booked[0];
  // oxlint-disable-next-line workspace/no-raf-query-waterfall -- the class and what is typed are only known once its sheet opens
  const handle = waterfallHandle(props.query, {
    booking: {
      locale: first?.locale ?? locale,
      participant: { name: first?.name ?? m.admin_class_preview_name() },
      sessionIds: first?.sessionIds ?? [cls.session.id],
    },
    bookingUrl: `${siteOrigin()}/booking/exempel`,
    cancellation: {
      date: cls.date,
      message: typed.trim() === "" ? null : typed.trim(),
      reason: reason.trim() === "" ? m.admin_class_preview_reason() : reason.trim(),
      sessionId: cls.session.id,
    },
    course: {
      cancelledClasses: props.context.cancelledClasses,
      sessions: course.sessions,
      startDate: course.startDate,
      title: course.title,
      venue: course.venue,
      weeks: course.weeks,
    },
    today: props.today,
  });
  const [renderedThenable, state] = useQuery(props.query, handle, { whilePending: "previous" });
  if (state.error !== null && state.error !== undefined) {
    return null;
  }
  const rendered = use(renderedThenable);
  return (
    <figure className="space-y-2" data-class-email-preview="">
      <figcaption className="text-sm text-muted-foreground">
        {m.admin_class_preview_caption({ subject: rendered.subject })}
      </figcaption>
      <iframe
        className="block h-[44rem] w-full rounded-lg border border-border bg-white"
        // Nothing in the message runs, submits or reaches this page.
        sandbox=""
        srcDoc={rendered.html}
        title={m.admin_class_preview_title()}
      />
    </figure>
  );
}

/** Why the backend refused, under the form. */
function CancelProblem(props: { control: Control<CancelValues> }) {
  const formState = useFormState({ control: props.control });
  const problem = formState.errors.root;
  if (!problem?.message) {
    return null;
  }
  return (
    <p
      className="rounded-lg border border-destructive/60 bg-destructive/10 p-3 text-sm"
      role="alert"
    >
      {problem.message}
    </p>
  );
}

/**
 * The email box and the message, which only matters when the box is ticked.
 * With nobody booked yet it still means something: whoever books before it
 * is final is emailed then.
 */
function EmailFields(props: { control: Control<CancelValues>; people: number }) {
  const emailParticipants = useWatch({ control: props.control, name: "emailParticipants" });
  return (
    <>
      <FormField
        control={props.control}
        name="emailParticipants"
        render={(field) => (
          <FormItem>
            <label className="flex cursor-pointer items-start gap-3">
              <FormControl>
                <input
                  checked={field.field.value}
                  className="mt-1 size-5 shrink-0 accent-blush"
                  name={field.field.name}
                  onBlur={field.field.onBlur}
                  onChange={(event) => {
                    field.field.onChange(event.target.checked);
                  }}
                  ref={field.field.ref}
                  type="checkbox"
                />
              </FormControl>
              <span>
                <span className="block font-semibold">
                  {props.people === 0
                    ? m.admin_class_cancel_email_nobody()
                    : m.admin_class_cancel_email({ count: props.people })}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {m.admin_class_cancel_email_hint()}
                </span>
              </span>
            </label>
          </FormItem>
        )}
      />
      {emailParticipants ? (
        <FormField
          control={props.control}
          name="message"
          render={(field) => (
            <FormItem>
              <FormLabel>{m.admin_class_cancel_message()}</FormLabel>
              <FormControl>
                <Textarea className="text-base md:text-base" rows={3} {...field.field} />
              </FormControl>
              <FormDescription>{m.admin_class_cancel_message_hint()}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}
    </>
  );
}

/**
 * "Ställ in": a sheet with the class, who is booked on it and whether they
 * have paid (refunds are hers to decide), the reason (public), whether to
 * email them and her own message, and the email as it will go. Opened and
 * closed by its trigger; once the class is cancelled, its row shows that
 * instead, and the sheet goes with the button.
 */
function CancelClassSheet(props: { actions: ClassActions; context: CancelContext }) {
  const context = props.context;
  const label = classLabel({
    date: context.cls.date,
    locale: context.locale,
    session: context.cls.session,
  });
  const people = context.booked.length;
  const form = useZodForm({
    defaultValues: { emailParticipants: people > 0, message: "", reason: "" },
    schema: cancelSchema,
  });
  return (
    <Sheet>
      <SheetTrigger
        data-cancel-class={context.cls.date}
        render={<Button className="h-11" type="button" variant="outline" />}
      >
        {m.admin_class_cancel()}
      </SheetTrigger>
      <SheetContent
        className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
        closeLabel={m.admin_class_cancel_close()}
      >
        <SheetHeader>
          <SheetTitle>{m.admin_class_cancel_title({ class: label })}</SheetTitle>
          <SheetDescription>{localized(context.course.title, context.locale)}</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-4 pb-6">
          <section aria-labelledby="cancel-booked" className="space-y-2">
            <h3 className="font-semibold" id="cancel-booked">
              {m.admin_class_booked_title({ count: people })}
            </h3>
            {people === 0 ? (
              <p className="text-sm text-muted-foreground">{m.admin_class_booked_none()}</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border text-sm">
                {context.booked.map((booking) => (
                  <li
                    className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 py-2"
                    data-booked={booking.status}
                    key={booking.id}
                  >
                    <span className="font-semibold">{booking.name}</span>
                    <span
                      className={
                        booking.status === "paid" ? "font-semibold" : "text-muted-foreground"
                      }
                    >
                      {paymentLabel(booking, context.locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {people === 0 ? null : (
              <p className="text-sm text-muted-foreground">{m.admin_class_refund_note()}</p>
            )}
          </section>
          <Form
            form={form}
            handleSubmit={async (values) => {
              await props.actions
                .onCancel({
                  courseId: context.course._id,
                  date: context.cls.date,
                  emailParticipants: values.emailParticipants,
                  message: values.message.trim() === "" ? null : values.message,
                  reason: values.reason,
                  sessionId: context.cls.session.id,
                })
                .then(
                  (answer) => {
                    if (answer.alreadyCancelled) {
                      toast.info(m.admin_class_already_cancelled_toast());
                      return;
                    }
                    toast.success(
                      values.emailParticipants
                        ? m.admin_class_cancelled_toast_emailed()
                        : m.admin_class_cancelled_toast(),
                    );
                  },
                  (error) => {
                    form.setError("root", {
                      message:
                        error instanceof Error ? error.message : m.admin_class_error_unknown(),
                      type: "refused",
                    });
                  },
                );
            }}
          >
            <div className="grid gap-5">
              <FormField
                control={form.control}
                name="reason"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.admin_class_cancel_reason()}</FormLabel>
                    <FormControl>
                      <Textarea className="text-base md:text-base" rows={2} {...field.field} />
                    </FormControl>
                    <FormDescription>{m.admin_class_cancel_reason_hint()}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <EmailFields control={form.control} people={people} />
              <CancelProblem control={form.control} />
              <SubmitButton className="h-11" variant="destructive">
                {m.admin_class_cancel_submit()}
              </SubmitButton>
              <Suspense
                fallback={
                  <p className="text-sm text-muted-foreground">{m.admin_class_preview_loading()}</p>
                }
              >
                <EmailPreview
                  context={context}
                  control={form.control}
                  query={props.actions.previewQuery}
                  today={props.actions.now.slice(0, 10)}
                />
              </Suspense>
            </div>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** One email of a cancelled class: to whom, where it stands, and "Försök igen" for one ours to fix. */
function CancellationEmailLine(props: {
  actions: ClassActions;
  email: CancellationEmail;
  locale: Locale;
  name: string;
}) {
  const email = props.email;
  const problem = isEmailProblem(email.status);
  const [retrying, startRetry] = useTransition();
  return (
    <li
      className={cn("py-1.5", problem && "font-semibold text-destructive")}
      data-email-status={email.status}
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span>{props.name}</span>
        <span>{emailStatusLabel(email)}</span>
      </span>
      <span className="block text-xs font-normal text-muted-foreground">
        {momentLabel(email.statusAt, props.locale)}
      </span>
      {(problem || email.status === "retrying") && email.problem !== null ? (
        <span className="block text-xs font-normal">{email.problem}</span>
      ) : null}
      {email.retryable ? (
        <Button
          className="mt-1 h-9"
          disabled={retrying}
          onClick={() => {
            startRetry(async () => {
              await props.actions.onRetryEmail(email.id).catch(() => {
                toast.error(m.admin_class_action_failed());
              });
            });
          }}
          size="sm"
          type="button"
          variant="outline"
        >
          {m.admin_class_email_retry()}
        </Button>
      ) : null}
    </li>
  );
}

/** What Sofie is told after "Ångra". */
const UNDO_TOASTS = {
  already_undone: () => toast.info(m.admin_class_undo_already_toast()),
  too_late: () => toast.error(m.admin_class_undo_too_late_toast()),
  undone: () => toast.success(m.admin_class_undone_toast()),
} as const satisfies Record<UndoOutcome, () => void>;

const intlLocale = { en: "en-GB", sv: "sv-SE" } as const satisfies Record<Locale, string>;

/** "10:46:02": when a cancellation becomes final, on the clock. */
function timeLabel(instant: number, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(instant);
}

/** CSS custom properties beside the usual ones, for the countdown's animation. */
type CountdownStyle = CSSProperties & Record<`--${string}`, number | string>;

/**
 * Just cancelled, nothing has happened yet: how long until it does (a CSS
 * countdown and bar, so nothing of ours ticks), and "Ångra". One made since
 * the page loaded starts at the whole window; one from before starts where
 * the window was at load. When the window passes, the backend's answer moves
 * the row on by itself.
 */
function PendingCancellation(props: {
  actions: ClassActions;
  cancellation: Cancellation;
  effectiveAt: number;
  /** The class's day and time, which the Undo button names. */
  label: string;
  locale: Locale;
}) {
  const cancellation = props.cancellation;
  const [undoing, startUndo] = useTransition();
  const windowMs = props.effectiveAt - cancellation.at;
  const elapsed = Math.min(windowMs, Math.max(0, props.actions.loadedAt - cancellation.at));
  const style: CountdownStyle = {
    "--undo-delay": `${-elapsed}ms`,
    "--undo-from": Math.round(windowMs / 1000),
    "--undo-ms": `${windowMs}ms`,
  };
  return (
    <div className="space-y-2 text-sm" data-undo-pending="">
      <p>
        <span className="font-semibold">{m.admin_class_reason_label()}</span> {cancellation.reason}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-baseline gap-3">
          {/* Seconds left, for the eye; the sentence says when, for everyone. */}
          <span
            aria-hidden="true"
            className="undo-countdown text-base font-semibold tabular-nums"
            data-undo-countdown=""
            style={style}
          />
          <span>{m.admin_class_pending({ time: timeLabel(props.effectiveAt, props.locale) })}</span>
        </p>
        <Button
          aria-label={m.admin_class_undo_label({ class: props.label })}
          className="h-11"
          disabled={undoing}
          onClick={() => {
            startUndo(async () => {
              await props.actions.onUndo(cancellation.id).then(
                (outcome) => {
                  UNDO_TOASTS[outcome]();
                },
                () => {
                  toast.error(m.admin_class_action_failed());
                },
              );
            });
          }}
          type="button"
          variant="outline"
        >
          {m.admin_class_undo()}
        </Button>
      </div>
      <div aria-hidden="true" className="h-1 overflow-hidden rounded bg-muted">
        <div className="undo-bar h-full bg-destructive" style={style} />
      </div>
    </div>
  );
}

/** A cancelled class: the reason, her message, and each email and where it stands. */
function CancelledDetails(props: {
  actions: ClassActions;
  bookings: ReadonlyArray<ClassBooking>;
  cancellation: Cancellation;
  locale: Locale;
}) {
  const cancellation = props.cancellation;
  return (
    <div className="space-y-2 text-sm" data-cancellation="">
      <p>
        <span className="font-semibold">{m.admin_class_reason_label()}</span> {cancellation.reason}
      </p>
      {cancellation.message === null ? null : (
        <p>
          <span className="font-semibold">{m.admin_class_message_label()}</span>{" "}
          {cancellation.message}
        </p>
      )}
      <p className="text-muted-foreground">
        {cancellation.emailParticipants && cancellation.emails.length > 0
          ? m.admin_class_cancelled_at_emailed({
              at: momentLabel(cancellation.at, props.locale),
              count: cancellation.emails.length,
            })
          : m.admin_class_cancelled_at({ at: momentLabel(cancellation.at, props.locale) })}
      </p>
      {cancellation.emails.length === 0 ? null : (
        <ul className="divide-y divide-border rounded-lg border border-border px-3">
          {cancellation.emails.map((email) => {
            const booking = props.bookings.find((candidate) => candidate.id === email.bookingId);
            return (
              <CancellationEmailLine
                actions={props.actions}
                email={email}
                key={email.id}
                locale={props.locale}
                name={
                  booking === undefined
                    ? email.to
                    : `${booking.name} · ${paymentLabel(booking, props.locale)}`
                }
              />
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * `/admin/courses/<id>/classes`: every class of a course, earliest first,
 * with how many are booked and have paid. A class that hasn't started has
 * "Ställ in" (`CancelClassSheet`); a cancelled one shows the reason, her
 * message, and each email to the people booked and where it stands, with
 * "Försök igen" for one that wasn't sent for a reason of ours. A
 * cancellation an edit of the course's dates left behind is named in a
 * warning: it shows nowhere else.
 *
 * @internal Exported for tests.
 */
export function CourseClassesView(props: {
  actions: ClassActions;
  course: ClassesCourse;
  data: CourseClassesData;
  locale: Locale;
}) {
  const course = props.course;
  // Every class of the course, earliest first, each with its cancellation if it has one.
  const classes = course.sessions
    .flatMap((session) =>
      classDates({
        startDate: course.startDate,
        weekday: session.weekday,
        weeks: course.weeks,
      }).map((date) => ({
        cancellation: props.data.cancellations.find(
          (cancellation) => cancellation.sessionId === session.id && cancellation.date === date,
        ),
        date,
        session,
      })),
    )
    .toSorted(
      (a, b) =>
        a.date.localeCompare(b.date) || a.session.startTime.localeCompare(b.session.startTime),
    );
  const orphans = props.data.cancellations.filter((cancellation) => !cancellation.matches);
  const cancelledClasses = props.data.cancellations
    .filter((cancellation) => cancellation.effectiveAt === null && cancellation.matches)
    .map((cancellation) => ({ date: cancellation.date, sessionId: cancellation.sessionId }));
  // The latest start a class may have and still be cancelled: after the undo window.
  const lastCancellable = stockholmDateTime(props.actions.loadedAt + props.data.undoWindowMs);
  return (
    <section className="space-y-6">
      <Link
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        params={{ courseId: course._id }}
        to="/admin/courses/$courseId"
      >
        {m.admin_bookings_back()}
      </Link>
      <PageHeader
        actions={null}
        intro={m.admin_classes_intro()}
        title={m.admin_classes_title({ course: localized(course.title, props.locale) })}
      />
      {orphans.length === 0 ? null : (
        <p
          className="rounded-lg border border-destructive/60 bg-destructive/10 p-3 text-sm"
          data-orphan-cancellations=""
          role="status"
        >
          {m.admin_classes_orphans({ count: orphans.length })}
        </p>
      )}
      {course.status === "draft" ? (
        <EmptyState body={m.admin_classes_draft_body()} title={m.admin_classes_draft()}>
          <Link
            className={TEXT_LINK}
            params={{ courseId: course._id }}
            to="/admin/courses/$courseId"
          >
            {m.admin_bookings_back()}
          </Link>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {classes.map((cls) => {
            const booked = props.data.bookings.filter((booking) =>
              booking.sessionIds.includes(cls.session.id),
            );
            const paid = booked.filter((booking) => booking.status === "paid").length;
            const start = `${cls.date}T${cls.session.startTime}`;
            const started = start <= props.actions.now;
            // It would start before a cancellation could become final: the backend refuses it.
            const tooSoon = !started && start <= lastCancellable;
            return (
              <li
                className={cn(
                  "space-y-3 p-4",
                  (started || tooSoon) && !cls.cancellation && "opacity-60",
                )}
                data-class={`${cls.session.id}-${cls.date}`}
                data-class-state={
                  cls.cancellation
                    ? cls.cancellation.effectiveAt === null
                      ? "cancelled"
                      : "pending"
                    : started
                      ? "past"
                      : tooSoon
                        ? "too_soon"
                        : "on"
                }
                key={`${cls.session.id}-${cls.date}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="block font-semibold">
                      {classLabel({ date: cls.date, locale: props.locale, session: cls.session })}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {m.admin_classes_booked({ booked: booked.length, paid })}
                    </span>
                  </div>
                  {cls.cancellation ? (
                    <Badge variant="destructive">
                      {cls.cancellation.effectiveAt === null
                        ? m.admin_classes_cancelled_badge()
                        : m.admin_classes_pending_badge()}
                    </Badge>
                  ) : started || tooSoon ? (
                    <span className="text-sm text-muted-foreground">
                      {started ? m.admin_classes_past() : m.admin_classes_too_soon()}
                    </span>
                  ) : (
                    <CancelClassSheet
                      actions={props.actions}
                      context={{ booked, cancelledClasses, cls, course, locale: props.locale }}
                    />
                  )}
                </div>
                {cls.cancellation && cls.cancellation.effectiveAt !== null ? (
                  <PendingCancellation
                    actions={props.actions}
                    cancellation={cls.cancellation}
                    effectiveAt={cls.cancellation.effectiveAt}
                    label={classLabel({
                      date: cls.date,
                      locale: props.locale,
                      session: cls.session,
                    })}
                    locale={props.locale}
                  />
                ) : null}
                {cls.cancellation && cls.cancellation.effectiveAt === null ? (
                  <CancelledDetails
                    actions={props.actions}
                    bookings={props.data.bookings}
                    cancellation={cls.cancellation}
                    locale={props.locale}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
