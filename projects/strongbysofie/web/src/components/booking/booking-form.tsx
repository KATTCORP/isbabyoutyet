import {
  BABY_AGE_MAX_LENGTH,
  CITY_MAX_LENGTH,
  HEALTH_MAX_LENGTH,
  NAME_PART_MAX_LENGTH,
  STREET_MAX_LENGTH,
  checkBooking,
} from "@strongbysofie/backend/src/bookingRules";
import type { BookingRequest } from "@strongbysofie/backend/src/bookingRules";
import type { PublicCourse, PublicCourseSession } from "@strongbysofie/backend/src/courses";
import { normalizePersonalNumber } from "@strongbysofie/backend/src/personalNumber";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFormField,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "@workspace/ui/lib/utils";
import type { ReactNode } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import type { ControllerRenderProps } from "react-hook-form";
import type { Control } from "react-hook-form";
import { z } from "zod";

import { BookingTerms } from "@/components/booking/booking-terms";
import { SessionAside } from "@/components/course-card";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { ASIDE, BUTTON, CAPS, HEADING, SECTION_RULE } from "@/components/site-ui";
import { TestAddressPicker } from "@/components/test-address-picker";
import { TestDataButton } from "@/components/test-data-button";
import { bookingFieldErrors } from "@/lib/booking-errors";
import type { BookingErrorField, BookingProblemContext } from "@/lib/booking-errors";
import { bookableCountsLabel, priceForSessions } from "@/lib/bookings";
import type { OnBook, StartBookingArgs } from "@/lib/bookings";
import { priceLabel, priceVatNote, sessionDayLabel, sessionDayName } from "@/lib/course-format";
import { isSessionFull } from "@/lib/course-spots";
import { loadTestData } from "@/lib/load-test-data";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** What the booking form edits, as the inputs hold it: Sofie's own form's questions. */
export type BookingFormValues = {
  /** "Jag är redo ✨": she listens to her body and trains on her own terms. */
  acceptedResponsibility: boolean;
  acceptedTerms: boolean;
  babyAge: string;
  city: string;
  email: string;
  firstName: string;
  health: string;
  instagramHandle: string;
  lastName: string;
  personalNumber: string;
  postalCode: string;
  sessionIds: Array<string>;
  street: string;
};

type BookingFormControl = Control<BookingFormValues, unknown, StartBookingArgs>;

/** What is being booked, and in which language the participant's emails should come. */
type BookingTarget = { course: PublicCourse; locale: Locale };

/** A blank form; a course with a single session day has it picked already, unless it is full. */
function bookingFormValues(course: PublicCourse): BookingFormValues {
  const only = course.sessions.length === 1 ? course.sessions[0] : undefined;
  return {
    acceptedResponsibility: false,
    acceptedTerms: false,
    babyAge: "",
    city: "",
    email: "",
    firstName: "",
    health: "",
    instagramHandle: "",
    lastName: "",
    personalNumber: "",
    postalCode: "",
    sessionIds: only && !isSessionFull(only) ? [only.id] : [],
    street: "",
  };
}

function optionalText(text: string) {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * The days that are ticked, in the course's order whatever order they were
 * ticked in. A day that filled up while it was ticked shows unticked and
 * can't be changed, so it no longer counts.
 */
function pickedSessions(sessionIds: ReadonlyArray<string>, course: PublicCourse) {
  return course.sessions.filter(
    (session) => sessionIds.includes(session.id) && !isSessionFull(session),
  );
}

/** The form's values as the request `checkBooking` reads and `bookings.start` takes. */
function bookingRequest(values: BookingFormValues, course: PublicCourse) {
  return {
    details: {
      babyAge: course.kind === "mammatraning" ? optionalText(values.babyAge) : null,
      health: values.health.trim(),
      instagramHandle: optionalText(values.instagramHandle),
    },
    participant: {
      address: {
        city: values.city.trim(),
        postalCode: values.postalCode.trim(),
        street: values.street.trim(),
      },
      // Optional: left empty, the booking's own page is where they follow it.
      contact:
        values.email.trim() === ""
          ? { kind: "none" }
          : { email: values.email.trim(), kind: "email" },
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      personalNumber: values.personalNumber.trim(),
    },
    sessionIds: pickedSessions(values.sessionIds, course).map((session) => session.id),
  } satisfies BookingRequest;
}

/** One message of the form, on the field it is about. */
type FormIssue = {
  field: Exclude<BookingErrorField, "root"> | "acceptedResponsibility" | "acceptedTerms";
  message: string;
};

/**
 * Everything wrong with the form as it stands. The backend's own
 * `checkBooking` decides what a valid request is, so the form and
 * `bookings.start` never disagree; the form adds what only it knows (the
 * two boxes to tick).
 */
function formIssues(values: BookingFormValues, target: BookingTarget): ReadonlyArray<FormIssue> {
  const course = target.course;
  const issues: Array<FormIssue> = [];
  const context: BookingProblemContext = { course, fullSessionIds: [], locale: target.locale };
  const check = checkBooking({
    course,
    request: bookingRequest(values, course),
    today: stockholmDate(Date.now()),
  });
  if (!check.ok) {
    for (const error of bookingFieldErrors(check.problems, context)) {
      // The form only shows for an open course, so nothing lands on `root` here.
      issues.push({
        field: error.field === "root" ? "sessionIds" : error.field,
        message: error.message,
      });
    }
  }
  if (!values.acceptedResponsibility) {
    issues.push({ field: "acceptedResponsibility", message: m.book_validation_ready() });
  }
  if (!values.acceptedTerms) {
    issues.push({ field: "acceptedTerms", message: m.book_validation_terms() });
  }
  return issues;
}

function bookingFormSchema(target: BookingTarget): z.ZodType<StartBookingArgs, BookingFormValues> {
  const course = target.course;
  return z
    .object({
      acceptedResponsibility: z.boolean(),
      acceptedTerms: z.boolean(),
      babyAge: z.string(),
      city: z.string(),
      email: z.string(),
      firstName: z.string(),
      health: z.string(),
      instagramHandle: z.string(),
      lastName: z.string(),
      personalNumber: z.string(),
      postalCode: z.string(),
      sessionIds: z.array(z.string()),
      street: z.string(),
    })
    .transform((values, ctx): StartBookingArgs => {
      const issues = formIssues(values, target);
      for (const issue of issues) {
        ctx.addIssue({ code: "custom", message: issue.message, path: [issue.field] });
      }
      if (issues.length > 0) {
        return z.NEVER;
      }
      return {
        acceptedResponsibility: true,
        acceptedTerms: true,
        courseId: course.id,
        locale: target.locale,
        ...bookingRequest(values, course),
      };
    });
}

const LABEL = "text-[0.9375rem] leading-[1.3] font-medium";

/** Big enough to tap, and 16px type so a phone doesn't zoom in on focus. */
const INPUT = "min-h-12 rounded-none bg-white px-[0.8rem] text-base md:text-base";

const DESCRIPTION = "text-[0.9375rem] leading-[1.4]";

const MESSAGE = "text-[0.9375rem] leading-[1.4] font-medium";

/**
 * A tick box with its words, drawn as a card: the whole card is the
 * `<label>`, so every part of it (padding, every line of text) ticks the
 * box. How it looks hovered, ticked, pressed and disabled is in
 * `styles/app.css` (`[data-choice]`), with the offset ink edge.
 */
const CHOICE =
  "flex min-h-12 w-full cursor-pointer items-start gap-[0.8rem] border-2 border-border bg-white px-[0.8rem] py-[0.7rem] leading-[1.4] select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink [&_input]:mt-[0.08rem] [&_input]:size-5 [&_input]:shrink-0 [&_input]:cursor-pointer [&_input]:accent-ink";

/** A session day: the main choice of the form, so a bigger card with a bigger box. */
const DAY_CHOICE = cn(
  CHOICE,
  "min-h-16 gap-4 px-4 py-3.5 text-[1.0625rem] [&_input]:mt-0.5 [&_input]:size-6",
);

/**
 * The form's four steps, top to bottom, and the fields each is done with.
 * "Before we train" asks nothing that is required, so it is done as soon as
 * the steps above it are.
 */
const STEP_FIELDS = [
  ["sessionIds"],
  ["firstName", "lastName", "personalNumber", "street", "postalCode", "city", "email"],
  ["instagramHandle", "health", "babyAge"],
  ["acceptedResponsibility", "acceptedTerms"],
] as const satisfies ReadonlyArray<ReadonlyArray<FormIssue["field"]>>;

/** Every field of the form, for what watches it all. */
const FORM_FIELDS = [
  "acceptedResponsibility",
  "acceptedTerms",
  "babyAge",
  "city",
  "email",
  "firstName",
  "health",
  "instagramHandle",
  "lastName",
  "personalNumber",
  "postalCode",
  "sessionIds",
  "street",
] as const satisfies ReadonlyArray<keyof BookingFormValues>;

/** Which step a section is, for its badge. */
type Step = { control: BookingFormControl; index: number; target: BookingTarget };

/**
 * A step's number, or a tick once it and every step above it is done, so
 * the ticks fill in from the top as the form is filled in. Nothing is
 * marked wrong here: that waits for the button.
 */
function StepBadge(props: { step: Step }) {
  // Re-render on every change; read the values as they are now.
  useWatch({ control: props.step.control, name: FORM_FIELDS });
  const values = useFormContext<BookingFormValues>().getValues();
  const open = new Set(formIssues(values, props.step.target).map((issue) => issue.field));
  const done = STEP_FIELDS.slice(0, props.step.index + 1).every((fields) =>
    fields.every((field) => !open.has(field)),
  );
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center border-2 border-ink font-display text-[1.25rem] leading-none transition-colors duration-150 motion-reduce:transition-none",
        done ? "bg-ink text-blush" : "bg-transparent text-ink",
      )}
      data-step-done={done ? "" : undefined}
    >
      {done ? (
        <>
          <span aria-hidden="true">✓</span>
          <span className="sr-only">{m.book_step_done()}</span>
        </>
      ) : (
        <span aria-hidden="true">{props.step.index + 1}</span>
      )}
    </span>
  );
}

function Section(props: { children: ReactNode; legend: string; step: Step }) {
  return (
    <fieldset className={SECTION_RULE}>
      <legend className="w-full">
        <span className="flex items-center gap-3">
          <StepBadge step={props.step} />
          <span className={`${HEADING} text-[1.75rem]`}>{props.legend}</span>
        </span>
      </legend>
      <div className="mt-4 grid gap-5">{props.children}</div>
    </fieldset>
  );
}

/** The days picked so far, in the course's order, and their price (`null` for a count without one). */
type PickedDays = {
  picked: ReadonlyArray<PublicCourseSession>;
  price: ReturnType<typeof priceForSessions>;
};

function usePickedDays(props: { control: BookingFormControl; course: PublicCourse }): PickedDays {
  const sessionIds = useWatch({ control: props.control, name: "sessionIds" });
  const picked = pickedSessions(sessionIds, props.course);
  return { picked, price: priceForSessions(props.course.prices, picked.length) };
}

/** The price for the days picked so far, or what can be picked instead. */
function BookingTotal(props: { control: BookingFormControl; target: BookingTarget }) {
  const { picked, price } = usePickedDays({
    control: props.control,
    course: props.target.course,
  });
  const count = picked.length;
  let text = m.book_total_pick();
  if (price !== null) {
    text = m.book_total({ price: priceLabel(price.amountSek, props.target.locale) });
  } else if (count > 0) {
    text = m.book_total_unavailable({
      options: bookableCountsLabel(props.target.course.prices, props.target.locale),
    });
  }
  const vatNote =
    price === null ? null : priceVatNote(props.target.course.priceVat, props.target.locale);
  return (
    <div>
      <p
        aria-live="polite"
        className={price === null ? "text-base text-muted-foreground" : `${HEADING} text-[2rem]`}
        data-booking-total=""
      >
        {text}
      </p>
      {vatNote === null ? null : (
        <p className="mt-1 text-sm text-muted-foreground" data-price-vat="">
          {vatNote}
        </p>
      )}
    </div>
  );
}

function SessionChoices(props: { control: BookingFormControl; target: BookingTarget }) {
  const course = props.target.course;
  const [only] = course.sessions;
  return (
    <FormField
      control={props.control}
      name="sessionIds"
      render={(field) => (
        <FormItem>
          {/* One day is nothing to choose between: it is what the booking is for. */}
          {course.sessions.length === 1 && only ? (
            <>
              {/* Still a message: the day can fill up while the form is open (SESSION_FULL). */}
              <FormMessage className={MESSAGE} />
              <div
                className={cn(
                  DAY_CHOICE,
                  "cursor-default border-ink bg-cream shadow-[0.25rem_0.25rem_0_var(--color-ink)]",
                )}
                data-fixed-day=""
              >
                <span>
                  <span className="block font-semibold">
                    {sessionDayLabel(course, { locale: props.target.locale, session: only })}
                  </span>
                  <SessionAside
                    course={course}
                    locale={props.target.locale}
                    noteClassName="text-base"
                    session={only}
                  />
                </span>
              </div>
            </>
          ) : (
            <>
              <p className="text-base text-muted-foreground">{m.book_days_hint()}</p>
              {/* Above the cards, where it is read before them and seen with the first. */}
              <FormMessage className={MESSAGE} />
              <DayCards field={field.field} target={props.target} />
            </>
          )}
        </FormItem>
      )}
    />
  );
}

/**
 * The day cards, each a tick box. The field's ref is on the first day
 * that isn't full, so focusing the first problem lands on one that can be
 * ticked (the form isn't shown when every day is full); each box says when
 * the choice is wrong, and the group and the boxes point at the message.
 */
function DayCards(props: {
  field: ControllerRenderProps<BookingFormValues, "sessionIds">;
  target: BookingTarget;
}) {
  const { error, formItemId, formMessageId } = useFormField();
  const { field, target } = props;
  const course = target.course;
  const firstOpen = course.sessions.find((session) => !isSessionFull(session));
  const invalid = error !== undefined;
  const describedBy = invalid ? formMessageId : undefined;
  return (
    <div
      aria-describedby={describedBy}
      aria-label={m.book_days_hint()}
      className="grid gap-2.5"
      id={formItemId}
      role="group"
    >
      {course.sessions.map((session) => {
        const full = isSessionFull(session);
        return (
          <label className={DAY_CHOICE} data-choice="" key={session.id}>
            <input
              aria-describedby={describedBy}
              aria-invalid={invalid}
              checked={field.value.includes(session.id) && !full}
              disabled={full}
              name={field.name}
              onBlur={field.onBlur}
              onChange={(event) => {
                const picked = new Set(field.value);
                if (event.target.checked) {
                  picked.add(session.id);
                } else {
                  picked.delete(session.id);
                }
                field.onChange(course.sessions.filter((s) => picked.has(s.id)).map((s) => s.id));
              }}
              ref={session === firstOpen ? field.ref : undefined}
              type="checkbox"
              value={session.id}
            />
            <span>
              <span className="block font-semibold">
                {sessionDayLabel(course, { locale: target.locale, session })}
              </span>
              <SessionAside
                course={course}
                locale={target.locale}
                noteClassName="text-base"
                session={session}
              />
            </span>
          </label>
        );
      })}
    </div>
  );
}

type TextFieldName =
  | "babyAge"
  | "city"
  | "email"
  | "firstName"
  | "instagramHandle"
  | "lastName"
  | "personalNumber"
  | "postalCode"
  | "street";

/** How an input helps the keyboard and the browser's autofill. */
type TextFieldInput = {
  autoComplete: string;
  inputMode: "email" | "numeric" | "text";
  maxLength: number;
  placeholder: string | undefined;
  type: "email" | "text";
};

/**
 * What a field's value becomes when it is left: a valid personnummer in the
 * one way it is written, or `null` to leave what was typed alone (it isn't
 * valid, and the field says so). It is read by the backend's own parser, so
 * the form and the server agree.
 */
const tidiers = {
  /** `ÅÅÅÅMMDD-NNNN`. */
  personalNumber: (typed: string) => {
    const digits = normalizePersonalNumber({ input: typed, today: stockholmDate(Date.now()) });
    return digits === null ? null : `${digits.slice(0, 8)}-${digits.slice(8)}`;
  },
} as const satisfies Record<string, (typed: string) => string | null>;

function TextField(props: {
  control: BookingFormControl;
  hint: string | null;
  input: TextFieldInput;
  label: string;
  name: TextFieldName;
  /** Rewrites a valid value when the field is left; never while typing. */
  tidy: keyof typeof tidiers | null;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem className="content-start">
          <FormLabel className={LABEL}>{props.label}</FormLabel>
          {props.hint === null ? null : (
            <FormDescription className={DESCRIPTION}>{props.hint}</FormDescription>
          )}
          <FormControl>
            <Input
              className={INPUT}
              {...props.input}
              {...field.field}
              onBlur={(event) => {
                const tidied = props.tidy === null ? null : tidiers[props.tidy](event.target.value);
                if (tidied !== null && tidied !== event.target.value) {
                  field.field.onChange(tidied);
                }
                field.field.onBlur();
              }}
            />
          </FormControl>
          <FormMessage className={MESSAGE} />
        </FormItem>
      )}
    />
  );
}

/** A box that must be ticked, under what ticking it says (`statement`, read out with the box). */
function CheckboxField(props: {
  control: BookingFormControl;
  label: string;
  name: "acceptedResponsibility" | "acceptedTerms";
  statement: string;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <FormDescription className="text-base leading-[1.4] text-foreground">
            {props.statement}
          </FormDescription>
          <label className={CHOICE} data-choice="">
            <FormControl>
              <input
                checked={field.field.value}
                name={field.field.name}
                onBlur={field.field.onBlur}
                onChange={(event) => {
                  field.field.onChange(event.target.checked);
                }}
                ref={field.field.ref}
                type="checkbox"
              />
            </FormControl>
            <span>{props.label}</span>
          </label>
          <FormMessage className={MESSAGE} />
        </FormItem>
      )}
    />
  );
}

/** A problem with the booking as a whole (too many attempts, a busy minute, a failed send). */
function FormProblem(props: { control: BookingFormControl }) {
  const formState = useFormState({ control: props.control });
  const message = formState.errors.root?.message;
  // Always there, so a screen reader hears it when its words come; out of sight while empty.
  return (
    <p
      className={cn(
        "border-[1.5px] border-destructive px-4 py-[0.8rem] leading-[1.45] font-medium text-destructive",
        !message && "sr-only",
      )}
      data-form-problem=""
      role="alert"
    >
      {message ?? ""}
    </p>
  );
}

/** "Boka min plats", or that it is being sent: spinning, and pressed no more. */
function BookingSubmit() {
  const formState = useFormState();
  return (
    <SubmitButton
      className={cn(
        BUTTON,
        // While sending: the shared pending look (dark, busy cursor), not the faded disabled one.
        "min-h-14 shrink-0 rounded-none px-4 tracking-[0.1em] data-pending:disabled:opacity-100 sm:px-6 sm:tracking-[0.16em]",
      )}
      data-pending={formState.isSubmitting ? "" : undefined}
      size="lg"
    >
      {formState.isSubmitting ? m.book_sending() : m.book_submit()}
    </SubmitButton>
  );
}

/**
 * The days picked and their price, beside the button: it rides along the
 * bottom of the screen from the moment the form comes into view and settles
 * at the form's end, so the price and the way to book are always a thumb
 * away. A problem with the booking as a whole shows on it, where it is
 * seen. On a phone it steps aside while a field is being typed in
 * (`styles/app.css`), so it never sits on the keyboard.
 */
function BookingBar(props: { control: BookingFormControl; target: BookingTarget }) {
  const course = props.target.course;
  const { picked, price } = usePickedDays({ control: props.control, course });
  const days =
    picked.length === 0
      ? m.book_bar_no_days()
      : new Intl.ListFormat(props.target.locale, { type: "conjunction" }).format(
          picked.map((session) => sessionDayName(course, { locale: props.target.locale, session })),
        );
  let priceText: ReactNode = null;
  if (price !== null) {
    priceText = (
      <span className={`${HEADING} block text-[1.75rem]`}>
        {priceLabel(price.amountSek, props.target.locale)}
      </span>
    );
  } else if (picked.length > 0) {
    priceText = <span className="block text-base font-medium">{m.book_bar_unavailable()}</span>;
  }
  return (
    <div
      className="surface-cream sticky bottom-0 z-20 -mx-5 grid min-w-0 gap-3 border-t-[3px] border-ink px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[opacity,translate] duration-200 motion-reduce:transition-none sm:bottom-4 sm:mx-0 sm:border-2 sm:px-4 sm:pb-3 sm:shadow-[0.3125rem_0.3125rem_0_var(--color-ink)]"
      data-booking-bar=""
    >
      <FormProblem control={props.control} />
      <div className="flex min-w-0 items-center justify-between gap-4">
        <p className="min-w-0">
          <span
            className={cn(
              CAPS,
              "block tracking-[0.08em] text-muted-foreground sm:tracking-[0.16em]",
            )}
          >
            {days}
          </span>
          {priceText}
        </p>
        <BookingSubmit />
      </div>
    </div>
  );
}

const TEXT = {
  autoComplete: "off",
  inputMode: "text",
  maxLength: 200,
  placeholder: undefined,
  type: "text",
} as const satisfies TextFieldInput;

/**
 * The booking form, asking what Sofie's own form asks: first the session
 * days, with the places left on each (full days can't be picked) and the
 * price for the days picked, so the choice that matters comes before the
 * paperwork; then first and last name, personnummer, address and email
 * (optional: without one, the booking's page is where they follow it);
 * Instagram (for the group chat), health and injuries, and mammaträning's
 * baby age; then that she listens to her body, and the course kind's terms.
 * Booking starts a Swish payment; the booking's page takes it from there.
 *
 * It checks itself with the backend's `checkBooking`, then hands
 * `bookings.start` args to `onBook`. A
 * `BOOKING_REJECTED` it answers shows on the fields it is about: a day that filled up
 * is unticked and named, and problems with the booking as a whole show
 * above the button, like any other failure.
 *
 * @internal Exported for tests.
 */
export function BookingFormView(props: {
  course: PublicCourse;
  locale: Locale;
  onBook: OnBook;
  /** Offer the test-address picker under the email field: local dev and previews only (`showTestAddresses`). */
  testAddresses: boolean;
  /** Offer the "fill in test data" button: local dev and previews only (`hasDemoLogin`). */
  testData: boolean;
}) {
  const target: BookingTarget = { course: props.course, locale: props.locale };
  const form = useZodForm({
    defaultValues: bookingFormValues(props.course),
    schema: bookingFormSchema(target),
  });
  const control = form.control;
  const isMamma = props.course.kind === "mammatraning";

  return (
    <Form
      confirm={null}
      form={form}
      handleSubmit={async (args) => {
        // `null` once it is booked (the route has moved on), or why not; `failed` if the call failed.
        const rejection = await props.onBook(args).catch(() => "failed" as const);
        if (rejection === "failed") {
          form.setError("root", { message: m.book_failed(), type: "server" });
          return;
        }
        if (rejection === null) {
          return;
        }
        const full = rejection.fullSessionIds;
        if (full.length > 0) {
          form.setValue(
            "sessionIds",
            args.sessionIds.filter((id) => !full.includes(id)),
          );
        }
        const errors = bookingFieldErrors(rejection.problems, {
          course: props.course,
          fullSessionIds: full,
          locale: props.locale,
        });
        for (const [index, problem] of errors.entries()) {
          form.setError(
            problem.field,
            { message: problem.message, type: "server" },
            { shouldFocus: index === 0 },
          );
        }
      }}
    >
      <div className="grid gap-10" data-booking-form="">
        {props.testData ? (
          <TestDataButton
            hint={m.test_data_booking_hint()}
            onFill={() => {
              // Loaded on the press, so production never fetches the test data.
              void loadTestData().then((testData) => {
                const typed = form.getValues();
                const test = testData.testBooking(testData.testSuffix());
                const free = props.course.sessions.find((session) => !isSessionFull(session));
                form.reset(
                  {
                    ...typed,
                    ...test,
                    acceptedResponsibility: true,
                    acceptedTerms: true,
                    // A tester who typed their own address gets the emails there.
                    email: typed.email.trim() === "" ? test.email : typed.email,
                    sessionIds: free ? [free.id] : [],
                  },
                  { keepDefaultValues: true },
                );
              });
            }}
          />
        ) : null}
        <Section
          legend={props.course.sessions.length > 1 ? m.book_days_legend() : m.book_day_fixed()}
          step={{ control, index: 0, target }}
        >
          <SessionChoices control={control} target={target} />
          <BookingTotal control={control} target={target} />
          {isMamma ? null : <p className={ASIDE}>{m.book_no_babies()}</p>}
        </Section>

        <Section legend={m.book_about_you()} step={{ control, index: 1, target }}>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
            <TextField
              control={control}
              hint={null}
              input={{ ...TEXT, autoComplete: "given-name", maxLength: NAME_PART_MAX_LENGTH }}
              label={m.book_first_name_label()}
              name="firstName"
              tidy={null}
            />
            <TextField
              control={control}
              hint={null}
              input={{ ...TEXT, autoComplete: "family-name", maxLength: NAME_PART_MAX_LENGTH }}
              label={m.book_last_name_label()}
              name="lastName"
              tidy={null}
            />
          </div>
          <p className={ASIDE}>{m.book_privacy_note()}</p>
          <TextField
            control={control}
            hint={m.book_personal_number_hint()}
            input={{
              ...TEXT,
              inputMode: "numeric",
              maxLength: 20,
              placeholder: m.book_personal_number_placeholder(),
            }}
            label={m.book_personal_number_label()}
            name="personalNumber"
            tidy="personalNumber"
          />
          <TextField
            control={control}
            hint={null}
            input={{ ...TEXT, autoComplete: "street-address", maxLength: STREET_MAX_LENGTH }}
            label={m.book_street_label()}
            name="street"
            tidy={null}
          />
          <div className="grid grid-cols-[9rem_1fr] gap-4">
            <TextField
              control={control}
              hint={null}
              input={{ ...TEXT, autoComplete: "postal-code", inputMode: "numeric", maxLength: 10 }}
              label={m.book_postal_code_label()}
              name="postalCode"
              tidy={null}
            />
            <TextField
              control={control}
              hint={null}
              input={{ ...TEXT, autoComplete: "address-level2", maxLength: CITY_MAX_LENGTH }}
              label={m.book_city_label()}
              name="city"
              tidy={null}
            />
          </div>
          <TextField
            control={control}
            hint={m.book_email_hint()}
            input={{ ...TEXT, autoComplete: "email", inputMode: "email", type: "email" }}
            label={m.book_email_label()}
            name="email"
            tidy={null}
          />
          {props.testAddresses ? (
            <TestAddressPicker
              onPick={(address) => {
                form.clearErrors("email");
                form.setValue("email", address, { shouldDirty: true });
              }}
            />
          ) : null}
        </Section>

        <Section legend={m.book_training_legend()} step={{ control, index: 2, target }}>
          <TextField
            control={control}
            hint={m.book_instagram_hint()}
            input={{ ...TEXT, maxLength: 40, placeholder: m.book_instagram_placeholder() }}
            label={m.book_instagram_label()}
            name="instagramHandle"
            tidy={null}
          />
          <FormField
            control={control}
            name="health"
            render={(field) => (
              <FormItem>
                <FormLabel className={LABEL}>{m.book_health_label()}</FormLabel>
                <FormDescription className={DESCRIPTION}>
                  {isMamma ? m.book_health_hint_mamma() : m.book_health_hint_tjej()}
                </FormDescription>
                <FormControl>
                  <Textarea
                    className={INPUT}
                    maxLength={HEALTH_MAX_LENGTH}
                    rows={3}
                    {...field.field}
                  />
                </FormControl>
                <FormMessage className={MESSAGE} />
              </FormItem>
            )}
          />
          {isMamma ? (
            <TextField
              control={control}
              hint={null}
              input={{
                ...TEXT,
                maxLength: BABY_AGE_MAX_LENGTH,
                placeholder: m.book_baby_age_placeholder(),
              }}
              label={m.book_baby_age_label()}
              name="babyAge"
              tidy={null}
            />
          ) : null}
        </Section>

        <Section legend={m.book_terms_legend()} step={{ control, index: 3, target }}>
          <CheckboxField
            control={control}
            label={m.book_ready_label()}
            name="acceptedResponsibility"
            statement={m.book_ready_statement()}
          />
          <BookingTerms kind={props.course.kind} />
          <CheckboxField
            control={control}
            label={m.book_accept_terms_label()}
            name="acceptedTerms"
            statement={m.book_terms_accept_intro()}
          />
        </Section>

        <BookingBar control={control} target={target} />
        <p className="-mt-7 text-center text-base text-muted-foreground">{m.book_pay_note()}</p>
      </div>
    </Form>
  );
}
