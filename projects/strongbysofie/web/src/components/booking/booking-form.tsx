import {
  BABY_AGE_MAX_LENGTH,
  CITY_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  STREET_MAX_LENGTH,
  checkBooking,
} from "@strongbysofie/backend/src/bookingRules";
import type { BookingRequest } from "@strongbysofie/backend/src/bookingRules";
import type { BookingConfirmation, Experience } from "@strongbysofie/backend/src/bookings";
import type { PublicCourse, PublicCourseSession } from "@strongbysofie/backend/src/courses";
import { normalizePersonalNumber } from "@strongbysofie/backend/src/personalNumber";
import { formatPhone, normalizePhone } from "@strongbysofie/backend/src/phone";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import type { ReactNode } from "react";
import { useFormState, useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { z } from "zod";

import { BookingTerms } from "@/components/booking/booking-terms";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { TestDataButton } from "@/components/test-data-button";
import { bookingFieldErrors, bookingRejection } from "@/lib/booking-errors";
import type { BookingErrorField, BookingProblemContext } from "@/lib/booking-errors";
import { bookableCountsLabel, priceForSessions } from "@/lib/bookings";
import type { StartBookingArgs } from "@/lib/bookings";
import { localized, priceLabel, sessionDayLabel } from "@/lib/course-format";
import { isSessionFull, spotsLabel } from "@/lib/course-spots";
import { loadTestData } from "@/lib/load-test-data";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const EXPERIENCES = ["new", "some", "experienced"] as const satisfies ReadonlyArray<Experience>;

/** What the booking form edits, as the inputs hold it. */
export type BookingFormValues = {
  acceptedTerms: boolean;
  babyAge: string;
  city: string;
  email: string;
  /** Empty until the participant picks one. */
  experience: Experience | "";
  instagramHandle: string;
  joinGroupChat: boolean;
  name: string;
  note: string;
  personalNumber: string;
  phone: string;
  postalCode: string;
  sessionIds: Array<string>;
  street: string;
};

type BookingFormControl = Control<BookingFormValues, unknown, StartBookingArgs>;

/** What is being booked, and in which language the participant's emails should come. */
type BookingTarget = { course: PublicCourse; locale: Locale };

const experienceLabels = {
  experienced: m.book_experience_experienced,
  new: m.book_experience_new,
  some: m.book_experience_some,
} as const satisfies Record<Experience, () => string>;

/** A blank form; a course with a single session day has it picked already, unless it is full. */
function bookingFormValues(course: PublicCourse): BookingFormValues {
  const only = course.sessions.length === 1 ? course.sessions[0] : undefined;
  return {
    acceptedTerms: false,
    babyAge: "",
    city: "",
    email: "",
    experience: "",
    instagramHandle: "",
    joinGroupChat: true,
    name: "",
    note: "",
    personalNumber: "",
    phone: "",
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
function pickedSessionIds(sessionIds: ReadonlyArray<string>, course: PublicCourse) {
  return course.sessions
    .filter((session) => sessionIds.includes(session.id) && !isSessionFull(session))
    .map((session) => session.id);
}

/** The form's values as the request `checkBooking` reads and `bookings.start` takes. */
function bookingRequest(values: BookingFormValues, course: PublicCourse) {
  const experience: Experience = values.experience === "" ? "new" : values.experience;
  return {
    details: {
      babyAge: course.kind === "mammatraning" ? optionalText(values.babyAge) : null,
      experience,
      instagramHandle: optionalText(values.instagramHandle),
      joinGroupChat: values.joinGroupChat,
      note: values.note.trim(),
    },
    participant: {
      address: {
        city: values.city.trim(),
        postalCode: values.postalCode.trim(),
        street: values.street.trim(),
      },
      email: values.email.trim(),
      name: values.name.trim(),
      personalNumber: values.personalNumber.trim(),
      phone: values.phone.trim(),
    },
    sessionIds: pickedSessionIds(values.sessionIds, course),
  } satisfies BookingRequest;
}

/** One message of the form, on the field it is about. */
type FormIssue = {
  field: Exclude<BookingErrorField, "root"> | "acceptedTerms" | "experience";
  message: string;
};

/**
 * Everything wrong with the form as it stands. The backend's own
 * `checkBooking` decides what a valid request is, so the form and
 * `bookings.start` never disagree; the form adds what only it knows (no
 * experience picked, terms not accepted).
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
  if (values.experience === "") {
    issues.push({ field: "experience", message: m.book_validation_experience() });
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
      acceptedTerms: z.boolean(),
      babyAge: z.string(),
      city: z.string(),
      email: z.string(),
      experience: z.enum([...EXPERIENCES, ""]),
      instagramHandle: z.string(),
      joinGroupChat: z.boolean(),
      name: z.string(),
      note: z.string(),
      personalNumber: z.string(),
      phone: z.string(),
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
        acceptedTerms: true,
        courseId: course.id,
        locale: target.locale,
        ...bookingRequest(values, course),
      };
    });
}

function Section(props: { children: ReactNode; legend: string }) {
  return (
    <fieldset className="noir-book__section">
      <legend className="noir-head text-[1.75rem]">{props.legend}</legend>
      <div className="mt-4 grid gap-5">{props.children}</div>
    </fieldset>
  );
}

/** The price for the days picked so far, or what can be picked instead. */
function BookingTotal(props: { control: BookingFormControl; target: BookingTarget }) {
  const sessionIds = useWatch({ control: props.control, name: "sessionIds" });
  const count = pickedSessionIds(sessionIds, props.target.course).length;
  const price = priceForSessions(props.target.course.prices, count);
  let text = m.book_total_pick();
  if (price !== null) {
    text = m.book_total({ price: priceLabel(price.amountSek, props.target.locale) });
  } else if (count > 0) {
    text = m.book_total_unavailable({
      options: bookableCountsLabel(props.target.course.prices, props.target.locale),
    });
  }
  return (
    <p
      aria-live="polite"
      className={price === null ? "noir-ash text-base" : "noir-head text-[2rem]"}
      data-booking-total=""
    >
      {text}
    </p>
  );
}

/** A session day's second line: the places left on it, then its note. */
function SessionAside(props: { session: PublicCourseSession; target: BookingTarget }) {
  const spots = spotsLabel({
    session: props.session,
    spotsPerSession: props.target.course.spotsPerSession,
  });
  const note = props.session.note;
  if (spots === null && note === null) {
    return null;
  }
  return (
    <>
      {spots === null ? null : <span className="noir-course__spots block">{spots}</span>}
      {note === null ? null : (
        <span className="noir-ash block text-base">{localized(note, props.target.locale)}</span>
      )}
    </>
  );
}

function SessionChoices(props: { control: BookingFormControl; target: BookingTarget }) {
  const course = props.target.course;
  const [only] = course.sessions;
  // One day is nothing to choose between: it is what the booking is for.
  if (course.sessions.length === 1 && only) {
    return (
      <div className="noir-choice noir-choice--fixed" data-fixed-day="">
        <span>
          <span className="block font-semibold">
            {sessionDayLabel(course, { locale: props.target.locale, session: only })}
          </span>
          <SessionAside session={only} target={props.target} />
        </span>
      </div>
    );
  }
  return (
    <FormField
      control={props.control}
      name="sessionIds"
      render={(field) => (
        <FormItem>
          <p className="noir-ash text-base">{m.book_days_hint()}</p>
          <div className="grid gap-2.5">
            {course.sessions.map((session) => {
              const full = isSessionFull(session);
              return (
                <label className="noir-choice" key={session.id}>
                  <input
                    checked={field.field.value.includes(session.id) && !full}
                    disabled={full}
                    name={field.field.name}
                    onBlur={field.field.onBlur}
                    onChange={(event) => {
                      const picked = new Set(field.field.value);
                      if (event.target.checked) {
                        picked.add(session.id);
                      } else {
                        picked.delete(session.id);
                      }
                      field.field.onChange(
                        course.sessions.filter((s) => picked.has(s.id)).map((s) => s.id),
                      );
                    }}
                    ref={session === course.sessions[0] ? field.field.ref : undefined}
                    type="checkbox"
                    value={session.id}
                  />
                  <span>
                    <span className="block font-semibold">
                      {sessionDayLabel(course, { locale: props.target.locale, session })}
                    </span>
                    <SessionAside session={session} target={props.target} />
                  </span>
                </label>
              );
            })}
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function ExperienceChoices(props: { control: BookingFormControl }) {
  return (
    <FormField
      control={props.control}
      name="experience"
      render={(field) => (
        <FormItem>
          <fieldset>
            <legend className="noir-book__label mb-2">{m.book_experience_legend()}</legend>
            <div className="grid gap-2.5">
              {EXPERIENCES.map((experience) => (
                <label className="noir-choice" key={experience}>
                  <input
                    checked={field.field.value === experience}
                    name={field.field.name}
                    onBlur={field.field.onBlur}
                    onChange={() => {
                      field.field.onChange(experience);
                    }}
                    ref={experience === EXPERIENCES[0] ? field.field.ref : undefined}
                    type="radio"
                    value={experience}
                  />
                  <span>{experienceLabels[experience]()}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

type TextFieldName =
  | "babyAge"
  | "city"
  | "email"
  | "instagramHandle"
  | "name"
  | "personalNumber"
  | "phone"
  | "postalCode"
  | "street";

/** How an input helps the keyboard and the browser's autofill. */
type TextFieldInput = {
  autoComplete: string;
  inputMode: "email" | "numeric" | "tel" | "text";
  maxLength: number;
  placeholder: string | undefined;
  type: "email" | "tel" | "text";
};

/**
 * What a field's value becomes when it is left: a valid personnummer or
 * phone number in the one way it is written, or `null` to leave what was
 * typed alone (it isn't valid, and the field says so). Both are read by the
 * backend's own parsers, so the form and the server agree.
 */
const tidiers = {
  /** `ÅÅÅÅMMDD-NNNN`. */
  personalNumber: (typed: string) => {
    const digits = normalizePersonalNumber({ input: typed, today: stockholmDate(Date.now()) });
    return digits === null ? null : `${digits.slice(0, 8)}-${digits.slice(8)}`;
  },
  /** `070-123 45 67`, or another country's number with its country code. */
  phone: (typed: string) => {
    const phone = normalizePhone(typed);
    return phone === null ? null : formatPhone(phone);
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
          <FormLabel className="noir-book__label">{props.label}</FormLabel>
          <FormControl>
            <Input
              className="noir-book__input"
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
          {props.hint === null ? null : <FormDescription>{props.hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function CheckboxField(props: {
  control: BookingFormControl;
  label: string;
  name: "acceptedTerms" | "joinGroupChat";
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <label className="noir-choice">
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
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** A problem with the booking as a whole (too many attempts, a busy minute, a failed send). */
function FormProblem(props: { control: BookingFormControl }) {
  const formState = useFormState({ control: props.control });
  const message = formState.errors.root?.message;
  if (!message) {
    return null;
  }
  return (
    <p className="noir-book__problem" role="alert">
      {message}
    </p>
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
 * The booking form: session days with the places left on each (full days
 * can't be picked) and the price for the days picked, who is booking, what
 * the invoice needs, their experience, mammaträning's baby age, Instagram
 * and the group chat, a note, and the course kind's terms.
 *
 * It checks itself with the backend's `checkBooking`, then hands
 * `bookings.start` args to `onBook` and its answer to `onBooked`. A
 * `BOOKING_REJECTED` shows on the fields it is about: a day that filled up
 * is unticked and named, and problems with the booking as a whole show
 * above the button, like any other failure.
 *
 * @internal Exported for tests.
 */
export function BookingFormView(props: {
  course: PublicCourse;
  locale: Locale;
  onBook: (args: StartBookingArgs) => Promise<BookingConfirmation>;
  onBooked: (confirmation: BookingConfirmation) => void;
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
      form={form}
      handleSubmit={async (args) => {
        await props.onBook(args).then(props.onBooked, (error) => {
          const rejection = bookingRejection(error);
          if (rejection === null) {
            form.setError("root", { message: m.book_failed(), type: "server" });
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
        });
      }}
    >
      <div className="grid gap-10">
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
                    acceptedTerms: true,
                    // A tester who typed their own address gets the emails there.
                    email: typed.email.trim() === "" ? test.email : typed.email,
                    experience: "some",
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
        >
          <SessionChoices control={control} target={target} />
          <BookingTotal control={control} target={target} />
          {isMamma ? null : <p className="noir-book__aside">{m.book_no_babies()}</p>}
        </Section>

        <Section legend={m.book_about_you()}>
          <TextField
            control={control}
            hint={null}
            input={{ ...TEXT, autoComplete: "name", maxLength: NAME_MAX_LENGTH }}
            label={m.book_name_label()}
            name="name"
            tidy={null}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              control={control}
              hint={null}
              input={{ ...TEXT, autoComplete: "email", inputMode: "email", type: "email" }}
              label={m.book_email_label()}
              name="email"
              tidy={null}
            />
            <TextField
              control={control}
              hint={m.book_phone_hint()}
              input={{ ...TEXT, autoComplete: "tel", inputMode: "tel", maxLength: 30, type: "tel" }}
              label={m.book_phone_label()}
              name="phone"
              tidy="phone"
            />
          </div>
        </Section>

        <Section legend={m.book_invoice_legend()}>
          <p className="noir-book__aside">{m.book_privacy_note()}</p>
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
        </Section>

        <Section legend={m.book_training_legend()}>
          <ExperienceChoices control={control} />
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
          <TextField
            control={control}
            hint={null}
            input={{ ...TEXT, maxLength: 40, placeholder: m.book_instagram_placeholder() }}
            label={m.book_instagram_label()}
            name="instagramHandle"
            tidy={null}
          />
          <CheckboxField control={control} label={m.book_group_chat_label()} name="joinGroupChat" />
          <FormField
            control={control}
            name="note"
            render={(field) => (
              <FormItem>
                <FormLabel className="noir-book__label">{m.book_note_label()}</FormLabel>
                <FormControl>
                  <Textarea
                    className="noir-book__input"
                    maxLength={NOTE_MAX_LENGTH}
                    placeholder={m.book_note_placeholder()}
                    rows={3}
                    {...field.field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <Section legend={m.book_terms_legend()}>
          <BookingTerms kind={props.course.kind} />
          <CheckboxField control={control} label={m.book_accept_terms()} name="acceptedTerms" />
        </Section>

        <div className="grid gap-3">
          <FormProblem control={control} />
          <SubmitButton className="noir-book__submit" size="lg">
            {m.book_submit()}
          </SubmitButton>
          <p className="noir-ash text-center text-base">{m.book_invoice_note()}</p>
        </div>
      </div>
    </Form>
  );
}
