import type {
  BookingPageState,
  BookingView,
  RetryPaymentProblem,
  RetryPaymentResult,
} from "@strongbysofie/backend/src/bookings";
import { Link } from "@tanstack/react-router";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "@workspace/ui/lib/utils";
import { z } from "zod";

import { BookingCalendarLink } from "@/components/add-to-calendar";
import {
  BookingConfirmation,
  GiveEmailForm,
  SaveLink,
} from "@/components/booking/booking-confirmation";
import type { OnGiveEmail } from "@/components/booking/booking-confirmation";
import { BookingShell } from "@/components/booking/booking-shell";
import { QrCode } from "@/components/booking/qr-code";
import { COURSE_RULE, FACTS, RECEIPT_FACTS } from "@/components/course-card";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { ASIDE, BUTTON, HEADING, LINE_BUTTON, LineIcon, MapsLink } from "@/components/site-ui";
import { dayLabel } from "@/lib/admin-bookings";
import {
  courseStartDate,
  isSingleClass,
  localized,
  priceLabel,
  sessionDayLabel,
} from "@/lib/course-format";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A link that leads nowhere, or to no booking: plainly so, with how to reach Sofie. */
function BookingNotFound() {
  return (
    <section data-booking-not-found="">
      <h1 className={`${HEADING} text-[clamp(2.2rem,9vw,3.25rem)]`}>
        {m.booking_not_found_title()}
      </h1>
      <p className="mt-4">{m.booking_not_found_body()}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a className={BUTTON} href={`mailto:${CONTACT_EMAIL}`}>
          {m.book_contact_cta()}
          <LineIcon className="size-4" name="arrow" />
        </a>
        <a className={LINE_BUTTON} href={INSTAGRAM_URL}>
          {m.home_cta_instagram()}
        </a>
      </div>
    </section>
  );
}

/** A payment that ended unpaid: the payer said no, Swish ended it, or nobody paid in time. */
type EndedUnpaid = Extract<BookingPageState, { kind: "expired" | "paymentFailed" }>;

/** What the page says of a payment that ended unpaid: its heading, and why. */
type EndedCopy = { readonly body: string; readonly title: string };

function endedCopy(state: EndedUnpaid): EndedCopy {
  if (state.kind === "expired") {
    return { body: m.booking_expired_body(), title: m.booking_expired_title() };
  }
  return state.reason === "declined"
    ? { body: m.booking_declined_body(), title: m.booking_declined_title() }
    : { body: m.booking_error_body(), title: m.booking_error_title() };
}

/** The heading: "Du är bokad!" only once paid (or for a legacy invoiced booking). */
function title(state: BookingPageState) {
  switch (state.kind) {
    case "startingPayment":
    case "awaitingPayment":
      return m.booking_paying_title();
    case "paymentFailed":
    case "expired":
      return endedCopy(state).title;
    case "paid":
    case "invoiced":
      return m.book_done_title();
    case "cancelled":
      return m.booking_cancelled_title();
  }
}

/** The line under the heading. */
function intro(booking: BookingView, locale: Locale) {
  const name = booking.participant.name;
  switch (booking.state.kind) {
    case "startingPayment":
    case "awaitingPayment":
      return m.booking_paying_body({ amount: priceLabel(booking.amountSek, locale), name });
    case "paymentFailed":
    case "expired":
      return endedCopy(booking.state).body;
    case "paid":
    case "invoiced":
      return m.book_done_body({ name });
    case "cancelled":
      return m.booking_cancelled_body({ email: CONTACT_EMAIL });
  }
}

/** Where the booking stands, in a few words. */
function statusLine(state: BookingPageState, locale: Locale) {
  switch (state.kind) {
    case "startingPayment":
    case "awaitingPayment":
      return m.booking_status_paying();
    case "paymentFailed":
    case "expired":
      return m.booking_status_unpaid();
    case "paid":
      return m.booking_status_paid({ date: dayLabel(state.paidOn, locale) });
    case "invoiced":
      return m.booking_status_booked();
    case "cancelled":
      return m.booking_status_cancelled();
  }
}

/** Whether the booking is booked: paid, or invoiced from before Swish. */
function isBooked(state: BookingPageState) {
  return state.kind === "paid" || state.kind === "invoiced";
}

const intlLocale = { en: "en-GB", sv: "sv-SE" } as const satisfies Record<Locale, string>;

/**
 * Pay with Swish: on a phone the "Öppna Swish" button leads (it opens the
 * Swish app with the payment request, which sends the payer back to
 * `callbackUrl`), elsewhere the QR code to scan with the Swish app does
 * (`D` and the request's token). Which one leads is CSS only. When it runs
 * out is said once, as a time: the page moves on by itself, no timers.
 */
function SwishPayment(props: {
  callbackUrl: string;
  expiresAt: number;
  locale: Locale;
  token: string;
}) {
  const time = new Intl.DateTimeFormat(intlLocale[props.locale], {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Stockholm",
  }).format(new Date(props.expiresAt));
  return (
    <section className="mt-8 grid gap-6" data-swish-payment="">
      <div className="grid gap-3 md:order-2">
        <a
          className={cn(
            BUTTON,
            "min-h-14 w-full justify-center text-[1.25rem] md:w-auto md:justify-self-start",
          )}
          href={`swish://paymentrequest?token=${encodeURIComponent(props.token)}&callbackurl=${encodeURIComponent(props.callbackUrl)}`}
        >
          {m.booking_swish_open()}
          <LineIcon className="size-4" name="arrow" />
        </a>
        <p className="text-muted-foreground">{m.booking_swish_open_hint()}</p>
      </div>
      <div className="flex flex-col items-center gap-4 border-2 border-ink bg-white p-5 sm:flex-row md:order-1">
        <QrCode
          className="size-40 shrink-0 md:size-56"
          label={m.booking_swish_qr_label()}
          value={`D${props.token}`}
        />
        <div className="grid gap-2 text-center sm:text-left">
          <h2 className={`${HEADING} text-[1.5rem]`}>{m.booking_swish_qr_title()}</h2>
          <p>{m.booking_swish_qr_body()}</p>
        </div>
      </div>
      <div className="grid gap-2 md:order-3">
        <p className="font-semibold">{m.booking_swish_expires({ time })}</p>
        <p className="flex items-center gap-2 text-muted-foreground">
          {/* Decorative: the words beside it are the status. */}
          <Spinner
            aria-hidden="true"
            aria-label={undefined}
            className="size-4 shrink-0 motion-reduce:animate-none"
            role="presentation"
          />
          {m.booking_swish_waiting()}
        </p>
      </div>
    </section>
  );
}

/** What the page says for each reason it can't start a new payment. */
const RETRY_PROBLEMS = {
  COURSE_ENDED: m.book_problem_course_ended,
  COURSE_NOT_OPEN: m.book_problem_course_not_open,
  NOT_FOUND: m.booking_not_found_title,
  NOT_NEEDED: m.booking_not_needed,
  PAYMENT_NOT_SET_UP: m.book_problem_payment_not_set_up,
  SESSION_FULL: m.booking_retry_session_full,
  TOO_MANY_ATTEMPTS: m.booking_retry_too_many,
} as const satisfies Record<RetryPaymentProblem, () => string>;

/** Start a new Swish payment for the booking (`bookings.retryPayment`). */
export type OnRetryPayment = () => Promise<RetryPaymentResult>;

/**
 * "Försök igen": a new Swish payment for the same booking. The page then
 * follows it live; a refusal, or a call that failed, is said under the
 * button.
 */
function RetryPayment(props: { onRetry: OnRetryPayment }) {
  const form = useZodForm({ defaultValues: {}, schema: z.object({}) });
  const problem = form.formState.errors.root?.message;
  return (
    <Form
      confirm={null}
      form={form}
      handleSubmit={async () => {
        const answer = await props.onRetry().catch(() => "failed" as const);
        if (answer === "failed") {
          form.setError("root", { message: m.booking_retry_failed(), type: "server" });
        } else if (answer.outcome === "rejected") {
          form.setError("root", { message: RETRY_PROBLEMS[answer.problem](), type: "server" });
        }
      }}
    >
      <div className="mt-6 grid gap-3" data-retry-payment="">
        <SubmitButton
          className={cn(BUTTON, "min-h-14 rounded-none text-[1.25rem] sm:justify-self-start")}
        >
          {m.booking_retry()}
        </SubmitButton>
        {problem === undefined ? null : (
          <p className="font-semibold text-destructive" role="alert">
            {problem}
          </p>
        )}
      </div>
    </Form>
  );
}

/**
 * Where the payment stands, under the intro: being set up, waiting to be
 * paid with Swish, or ended unpaid with "Försök igen" (or why it can't be
 * tried again). Nothing once the booking is booked or cancelled.
 */
function PaymentSection(props: {
  callbackUrl: string;
  locale: Locale;
  onRetry: OnRetryPayment;
  state: BookingPageState;
}) {
  const state = props.state;
  switch (state.kind) {
    case "startingPayment":
      return (
        <p
          aria-live="polite"
          className="mt-8 flex items-center gap-3 font-medium"
          data-starting-payment=""
          role="status"
        >
          <Spinner
            aria-hidden="true"
            aria-label={undefined}
            className="size-5 shrink-0 motion-reduce:animate-none"
            role="presentation"
          />
          {m.booking_paying_starting()}
        </p>
      );
    case "awaitingPayment":
      return (
        <SwishPayment
          callbackUrl={props.callbackUrl}
          expiresAt={state.expiresAt}
          locale={props.locale}
          token={state.token}
        />
      );
    case "paymentFailed":
    case "expired":
      return state.retry.kind === "available" ? (
        <RetryPayment onRetry={props.onRetry} />
      ) : (
        <p className={cn(ASIDE, "mt-6 font-medium")} data-retry-unavailable={state.retry.problem}>
          {RETRY_PROBLEMS[state.retry.problem]()}
        </p>
      );
    case "paid":
    case "invoiced":
    case "cancelled":
      return null;
  }
}

/** What happens between booking and the first class; said once it is booked. */
function WhatHappensNext(props: { booking: BookingView }) {
  const booking = props.booking;
  const hasEmail = booking.participant.contact.kind === "email";
  return (
    <>
      <h2 className={`${HEADING} mt-10 text-[1.75rem]`}>{m.book_done_next()}</h2>
      <ul className="mt-3 grid gap-3">
        <li>
          {booking.state.kind === "invoiced"
            ? m.book_done_invoice()
            : hasEmail
              ? m.book_done_receipt_email()
              : m.book_done_receipt_page()}
        </li>
        <li>{m.book_done_group_chat()}</li>
        {booking.course.kind === "tjejtraning" ? <li>{m.book_no_babies()}</li> : null}
        <li>{m.book_done_questions({ email: CONTACT_EMAIL })}</li>
      </ul>
    </>
  );
}

/**
 * The booking's email: where its confirmation is (an email given), the form
 * to give one (`canGiveEmail`: none given, or the confirmation didn't
 * arrive), and the box to save the page's link when the page is the only
 * record or the confirmation isn't delivered yet. Nothing for a cancelled
 * booking.
 */
function EmailSection(props: {
  booking: BookingView;
  onGiveEmail: OnGiveEmail;
  testAddresses: boolean;
}) {
  const booking = props.booking;
  const contact = booking.participant.contact;
  if (booking.state.kind === "cancelled") {
    return null;
  }
  const saveLink =
    contact.kind === "none" ||
    (contact.confirmation !== "delivered" && contact.confirmation !== "unknown");
  return (
    <>
      {contact.kind === "email" ? (
        <BookingConfirmation
          email={contact.email}
          phase={contact.confirmation}
          reference={booking.reference}
        />
      ) : null}
      {booking.canGiveEmail ? (
        <GiveEmailForm
          kind={contact.kind === "none" ? "add" : "fix"}
          onGiveEmail={props.onGiveEmail}
          testAddresses={props.testAddresses}
        />
      ) : null}
      {saveLink ? <SaveLink noEmail={contact.kind === "none"} /> : null}
    </>
  );
}

function Booking(props: {
  booking: BookingView;
  callbackUrl: string;
  locale: Locale;
  onGiveEmail: OnGiveEmail;
  onRetry: OnRetryPayment;
  testAddresses: boolean;
}) {
  const booking = props.booking;
  const course = booking.course;
  const state = booking.state;
  return (
    <section
      aria-labelledby="booking-title"
      data-booking-page={booking.reference}
      data-booking-status={state.kind}
    >
      <h1 className={`${HEADING} text-[clamp(2.2rem,9vw,3.25rem)]`} id="booking-title">
        {title(state)}
      </h1>
      <p className="mt-4">{intro(booking, props.locale)}</p>
      <PaymentSection
        callbackUrl={props.callbackUrl}
        locale={props.locale}
        onRetry={props.onRetry}
        state={state}
      />
      <EmailSection
        booking={booking}
        onGiveEmail={props.onGiveEmail}
        testAddresses={props.testAddresses}
      />

      <dl className={cn(COURSE_RULE, FACTS, RECEIPT_FACTS, "mt-8")}>
        <dt>{m.booking_status_label()}</dt>
        <dd className="font-semibold">{statusLine(state, props.locale)}</dd>
        {state.kind === "paid" ? (
          <>
            <dt>{m.booking_receipt_label()}</dt>
            <dd className="font-semibold tracking-wider">{state.receiptNumber}</dd>
          </>
        ) : null}
        <dt>{m.book_done_reference()}</dt>
        <dd className="font-semibold tracking-wider">{booking.reference}</dd>
        <dt>{m.book_done_course()}</dt>
        <dd>
          <span className="block font-semibold">{localized(course.title, props.locale)}</span>
          {isSingleClass(course) ? null : (
            <span className="block text-muted-foreground">
              {m.book_done_starts({
                date: courseStartDate(course, props.locale),
                weeks: course.weeks,
              })}
            </span>
          )}
        </dd>
        <dt>{booking.sessions.length === 1 ? m.book_done_day() : m.book_done_days()}</dt>
        <dd>
          <ul>
            {booking.sessions.map((session) => (
              <li key={session.id}>{sessionDayLabel(course, { locale: props.locale, session })}</li>
            ))}
          </ul>
        </dd>
        <dt>{m.course_where()}</dt>
        <dd>
          <MapsLink className="inline-block" venue={course.venue} />
        </dd>
        <dt>{state.kind === "paid" ? m.booking_amount_paid() : m.book_done_amount()}</dt>
        <dd className="font-semibold tabular-nums">
          {priceLabel(booking.amountSek, props.locale)}
        </dd>
      </dl>
      {isBooked(state) ? (
        <BookingCalendarLink
          className="mt-4"
          sessionIds={booking.sessions.map((session) => session.id)}
          slug={course.slug}
        />
      ) : null}

      {isBooked(state) ? <WhatHappensNext booking={booking} /> : null}
      {state.kind === "cancelled" || booking.participant.contact.kind === "none" ? null : (
        <p className={cn(ASIDE, "mt-8")}>{m.booking_keep_link()}</p>
      )}

      <Link className={cn(BUTTON, "mt-8")} to="/">
        {m.book_done_home()}
        <LineIcon className="size-4" name="arrow" />
      </Link>
    </section>
  );
}

/**
 * A booking's own page, `/booking/$token`, which whoever has the link can
 * come back to: what was booked (a single class by its date), what it
 * costs, the reference, and where it stands, live (`BookingPageState`):
 * the Swish payment being set up, waiting to be paid (a button that opens
 * Swish on this phone, a QR code for another, and when it runs out), ended
 * unpaid with "Försök igen", paid ("Du är bokad!", the receipt number and
 * the day, the confirmation email's progress, and the days for a
 * calendar), invoiced (legacy), or cancelled. A booking without an email
 * can be given one here, as can one whose confirmation didn't arrive.
 * `null` is a link to no booking. It shows the name and the email, and
 * never the personnummer or the address, which it doesn't have.
 *
 * @internal Exported for tests.
 */
export function BookingStatusView(props: {
  booking: BookingView | null;
  /** This page's whole URL, where Swish sends the payer back. */
  callbackUrl: string;
  locale: Locale;
  onGiveEmail: OnGiveEmail;
  onRetry: OnRetryPayment;
  /** Offer the test-address picker on the email form: local dev and previews only. */
  testAddresses: boolean;
}) {
  return (
    <BookingShell>
      {props.booking === null ? (
        <BookingNotFound />
      ) : (
        <Booking
          booking={props.booking}
          callbackUrl={props.callbackUrl}
          locale={props.locale}
          onGiveEmail={props.onGiveEmail}
          onRetry={props.onRetry}
          testAddresses={props.testAddresses}
        />
      )}
    </BookingShell>
  );
}
