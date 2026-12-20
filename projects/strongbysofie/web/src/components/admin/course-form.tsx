import { COURSE_KINDS, COURSE_STATUSES, WEEKDAYS } from "@strongbysofie/backend/src/courseRules";
import type { CourseStatus } from "@strongbysofie/backend/src/courseRules";
import type { Weekday } from "@strongbysofie/backend/src/courses";
import type { SellerVat } from "@strongbysofie/backend/src/seller";
import { Link } from "@tanstack/react-router";
import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { Textarea } from "@workspace/ui/components/textarea";
import type { ReactNode } from "react";
import { useFieldArray, useFormState, useWatch } from "react-hook-form";
import type { Control, UseFormGetValues, UseFormSetValue } from "react-hook-form";
import { z } from "zod";

import { Ask } from "@workspace/ui-patterns/ask";
import { TEXT_LINK } from "@/components/admin/admin-ui";
import { CoursePreview } from "@/components/admin/course-preview";
import { courseStatusAdminLabel } from "@/components/admin/course-status-badge";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { DraftNote } from "@/components/draft-note";
import { TestDataButton } from "@/components/test-data-button";
import { dayLabel } from "@/lib/admin-bookings";
import {
  activeSessions,
  courseFormIssues,
  courseInput,
  endTimeFollowing,
  newSessionRow,
  startDayMismatch,
  weekdayOfDate,
} from "@/lib/course-form";
import type { CourseFormValues, CourseFormat, CourseInput } from "@/lib/course-form";
import { courseKindLabel, weekdayPlural } from "@/lib/course-format";
import { loadTestData } from "@/lib/load-test-data";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const weekdayNames = {
  1: m.weekday_1,
  2: m.weekday_2,
  3: m.weekday_3,
  4: m.weekday_4,
  5: m.weekday_5,
  6: m.weekday_6,
  7: m.weekday_7,
} as const satisfies Record<Weekday, () => string>;

/** The course form's control: its input values, parsed into a {@link CourseInput}. */
type CourseFormControl = Control<CourseFormValues, unknown, CourseInput>;

/** What the parts of the form that change other inputs need. */
type CourseFormHandle = {
  control: CourseFormControl;
  getValues: UseFormGetValues<CourseFormValues>;
  setValue: UseFormSetValue<CourseFormValues>;
};

/** Big enough to tap, and 16px type so a phone doesn't zoom in on focus. */
const INPUT = "h-11 text-base md:text-base";
const SELECT = "w-full [&_select]:h-11 [&_select]:text-base";

/** The form's own rules (`courseFormIssues`), each on its input, then the course they make. */
function courseFormSchema(): z.ZodType<CourseInput, CourseFormValues> {
  return z.custom<CourseFormValues>().transform((values, ctx): CourseInput => {
    const issues = courseFormIssues(values);
    for (const issue of issues) {
      ctx.addIssue({ code: "custom", message: issue.message, path: issue.path.split(".") });
    }
    return issues.length > 0 ? z.NEVER : courseInput(values);
  });
}

type TextFieldName =
  | "summaryEn"
  | "summarySv"
  | "titleEn"
  | "titleSv"
  | "venueAddress"
  | "venueCity"
  | "venueName";

function TextField(props: {
  control: CourseFormControl;
  hint: string | null;
  label: string;
  multiline: boolean;
  name: TextFieldName;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <FormControl>
            {props.multiline ? (
              <Textarea className="text-base md:text-base" rows={3} {...field.field} />
            ) : (
              <Input className={INPUT} {...field.field} />
            )}
          </FormControl>
          {props.hint === null ? null : <FormDescription>{props.hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** A whole number typed with the number pad. */
function NumberField(props: {
  control: CourseFormControl;
  hint: string | null;
  label: string;
  name: "spotsPerSession" | "weeks" | `prices.${number}`;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <FormControl>
            <Input className={INPUT} inputMode="numeric" {...field.field} />
          </FormControl>
          {props.hint === null ? null : <FormDescription>{props.hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function Fieldset(props: { children: ReactNode; legend: string }) {
  return (
    <fieldset className="space-y-4 rounded-lg border border-border p-4 sm:p-6">
      <legend className="px-2 font-display text-xl uppercase">{props.legend}</legend>
      {props.children}
    </fieldset>
  );
}

/** A radio with a line under it saying what picking it does. */
function Choice(props: {
  checked: boolean;
  description: string;
  label: string;
  name: string;
  onChange: () => void;
  value: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-checked:border-primary has-checked:bg-card">
      <input
        checked={props.checked}
        className="mt-1 size-5 shrink-0 accent-blush"
        name={props.name}
        onChange={props.onChange}
        type="radio"
        value={props.value}
      />
      <span>
        <span className="block font-semibold">{props.label}</span>
        <span className="block text-sm text-muted-foreground">{props.description}</span>
      </span>
    </label>
  );
}

const formatChoices = [
  {
    description: m.admin_course_format_round_hint,
    label: m.admin_course_format_round,
    value: "round",
  },
  {
    description: m.admin_course_format_single_hint,
    label: m.admin_course_format_single,
    value: "single",
  },
] as const satisfies ReadonlyArray<{
  description: () => string;
  label: () => string;
  value: CourseFormat;
}>;

/** A round of several weeks, or a single class: decides which inputs the form asks for. */
function FormatChoice(props: { control: CourseFormControl }) {
  return (
    <FormField
      control={props.control}
      name="format"
      render={(field) => (
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">{m.admin_course_format()}</legend>
          {formatChoices.map((choice) => (
            <Choice
              checked={field.field.value === choice.value}
              description={choice.description()}
              key={choice.value}
              label={choice.label()}
              name={field.field.name}
              onChange={() => {
                field.field.onChange(choice.value);
              }}
              value={choice.value}
            />
          ))}
        </fieldset>
      )}
    />
  );
}

const statusHints = {
  closed: m.admin_course_status_closed_hint,
  draft: m.admin_course_status_draft_hint,
  full: m.admin_course_status_full_hint,
  open: m.admin_course_status_open_hint,
} as const satisfies Record<CourseStatus, () => string>;

function StatusChoice(props: { control: CourseFormControl }) {
  return (
    <FormField
      control={props.control}
      name="status"
      render={(field) => (
        <div className="grid gap-3 sm:grid-cols-2">
          {COURSE_STATUSES.map((status) => (
            <Choice
              checked={field.field.value === status}
              description={statusHints[status]()}
              key={status}
              label={courseStatusAdminLabel(status)}
              name={field.field.name}
              onChange={() => {
                field.field.onChange(status);
              }}
              value={status}
            />
          ))}
        </div>
      )}
    />
  );
}

/**
 * The start date. A course with one class day meets on the day it starts,
 * so picking a date sets that day's weekday.
 */
function StartDateField(props: { form: CourseFormHandle; label: string }) {
  return (
    <FormField
      control={props.form.control}
      name="startDate"
      render={(field) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <FormControl>
            <Input
              className={INPUT}
              type="date"
              {...field.field}
              onChange={(event) => {
                field.field.onChange(event);
                const weekday = weekdayOfDate(event.target.value);
                if (weekday !== null && props.form.getValues("sessions").length === 1) {
                  props.form.setValue("sessions.0.weekday", weekday, { shouldDirty: true });
                }
              }}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * Says plainly when a round starts on a weekday it doesn't meet on, and
 * offers the fix: move the start to the first class day, or (with one class
 * day) hold the class on the day it starts.
 */
function StartDayHint(props: { form: CourseFormHandle; locale: Locale }) {
  const [format, sessions, startDate] = useWatch({
    control: props.form.control,
    name: ["format", "sessions", "startDate"],
  });
  const mismatch = startDayMismatch({ format, sessions, startDate });
  if (mismatch === null) {
    return null;
  }
  const days = new Intl.ListFormat(props.locale, { type: "conjunction" }).format(
    sessions.map((session) => weekdayPlural(session.weekday)),
  );
  return (
    <div
      className="space-y-3 rounded-lg border border-primary/60 bg-primary/10 p-4 text-sm"
      role="status"
    >
      <p>
        {m.admin_course_start_day_mismatch({
          days,
          weekday: weekdayNames[mismatch.startWeekday](),
        })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            props.form.setValue("startDate", mismatch.nextStartDate, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
          type="button"
          variant="secondary"
        >
          {m.admin_course_start_day_move({
            date: dayLabel(mismatch.nextStartDate, props.locale),
          })}
        </Button>
        {sessions.length === 1 ? (
          <Button
            onClick={() => {
              props.form.setValue("sessions.0.weekday", mismatch.startWeekday, {
                shouldDirty: true,
              });
              props.form.setValue("startDate", startDate, { shouldValidate: true });
            }}
            type="button"
            variant="secondary"
          >
            {m.admin_course_start_day_switch({ days: weekdayPlural(mismatch.startWeekday) })}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** A class's start and end. Moving the start moves the end with it, so the class stays as long. */
function TimeFields(props: { form: CourseFormHandle; index: number }) {
  const index = props.index;
  return (
    <>
      <FormField
        control={props.form.control}
        name={`sessions.${index}.startTime`}
        render={(field) => (
          <FormItem>
            <FormLabel>{m.admin_course_start_time()}</FormLabel>
            <FormControl>
              <Input
                className={INPUT}
                type="time"
                {...field.field}
                onChange={(event) => {
                  const endTime = endTimeFollowing({
                    endTime: props.form.getValues(`sessions.${index}.endTime`),
                    newStartTime: event.target.value,
                    startTime: field.field.value,
                  });
                  field.field.onChange(event);
                  if (endTime !== null) {
                    props.form.setValue(`sessions.${index}.endTime`, endTime, {
                      shouldDirty: true,
                    });
                  }
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={props.form.control}
        name={`sessions.${index}.endTime`}
        render={(field) => (
          <FormItem>
            <FormLabel>{m.admin_course_end_time()}</FormLabel>
            <FormControl>
              <Input className={INPUT} type="time" {...field.field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

function NoteField(props: { control: CourseFormControl; index: number }) {
  return (
    <FormField
      control={props.control}
      name={`sessions.${props.index}.noteSv`}
      render={(field) => (
        <FormItem className="sm:col-span-2">
          <FormLabel>{m.admin_course_note()}</FormLabel>
          <FormControl>
            <Input
              className={INPUT}
              placeholder={m.admin_course_note_placeholder()}
              {...field.field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** A round's class days: which weekday, from when to when, and a note. */
function SessionRows(props: { form: CourseFormHandle }) {
  const control = props.form.control;
  const rows = useFieldArray({ control, keyName: "key", name: "sessions" });
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">{m.admin_course_sessions()}</h3>
      {rows.fields.map((row, index) => (
        <div
          className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2"
          data-session-row=""
          key={row.key}
        >
          <FormField
            control={control}
            name={`sessions.${index}.weekday`}
            render={(field) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>{m.admin_course_weekday()}</FormLabel>
                <FormControl>
                  <NativeSelect
                    className={SELECT}
                    name={field.field.name}
                    onBlur={field.field.onBlur}
                    onChange={(event) => {
                      field.field.onChange(Number(event.target.value));
                    }}
                    ref={field.field.ref}
                    value={String(field.field.value)}
                  >
                    {WEEKDAYS.map((weekday) => (
                      <NativeSelectOption key={weekday} value={weekday}>
                        {weekdayPlural(weekday)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <TimeFields form={props.form} index={index} />
          <NoteField control={control} index={index} />
          {rows.fields.length > 1 ? (
            <Button
              className="h-11 sm:col-span-2 sm:justify-self-start"
              onClick={() => {
                rows.remove(index);
              }}
              type="button"
              variant="outline"
            >
              {m.admin_course_remove_session()}
            </Button>
          ) : null}
        </div>
      ))}
      <Button
        className="h-11"
        onClick={() => {
          const taken = props.form.getValues("sessions").map((session) => session.weekday);
          rows.append(newSessionRow(WEEKDAYS.find((weekday) => !taken.includes(weekday)) ?? 2));
        }}
        type="button"
        variant="secondary"
      >
        {m.admin_course_add_session()}
      </Button>
    </div>
  );
}

/** When the course meets: a round's start, length and class days, or a single class's date and time. */
function WhenFields(props: { form: CourseFormHandle; locale: Locale }) {
  const format = useWatch({ control: props.form.control, name: "format" });
  if (format === "single") {
    return (
      <Fieldset legend={m.admin_course_when()}>
        <StartDateField form={props.form} label={m.admin_course_date()} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TimeFields form={props.form} index={0} />
          <NoteField control={props.form.control} index={0} />
        </div>
      </Fieldset>
    );
  }
  return (
    <Fieldset legend={m.admin_course_when()}>
      <div className="grid gap-4 sm:grid-cols-2">
        <StartDateField form={props.form} label={m.admin_course_start_date()} />
        <NumberField
          control={props.form.control}
          hint={null}
          label={m.admin_course_weeks()}
          name="weeks"
        />
      </div>
      <StartDayHint form={props.form} locale={props.locale} />
      <SessionRows form={props.form} />
    </Fieldset>
  );
}

/**
 * What a price is in, after the seller's VAT setting: "kr, inkl. 6 % moms"
 * when registered, "kr" when not, "kr, inkl. eventuell moms" until the
 * seller details are saved. Prices are stored with VAT included.
 */
function priceUnit(opts: { locale: Locale; vat: SellerVat | null }) {
  if (opts.vat === null) {
    return m.admin_course_price_unit_maybe_vat();
  }
  if (!opts.vat.registered) {
    return m.admin_course_price_unit();
  }
  return m.admin_course_price_unit_vat({
    rate: new Intl.NumberFormat(opts.locale).format(opts.vat.ratePercent),
  });
}

function priceLabelFor(opts: { daysPerWeek: number; format: CourseFormat; unit: string }) {
  if (opts.format === "single") {
    return m.admin_course_price_single({ unit: opts.unit });
  }
  return opts.daysPerWeek === 1
    ? m.admin_course_price_one_day({ unit: opts.unit })
    : m.admin_course_price_days({ count: opts.daysPerWeek, unit: opts.unit });
}

/** Under the prices: no VAT when not registered, where to say so until the details are saved. */
function PriceVatHint(props: { vat: SellerVat | null }) {
  if (props.vat?.registered === true) {
    return null;
  }
  return (
    <p className="text-sm text-muted-foreground" data-price-vat-hint>
      {props.vat === null ? (
        <>
          {m.admin_course_price_vat_unknown()}{" "}
          <Link className={TEXT_LINK} to="/admin/settings">
            {m.admin_course_price_vat_link()}
          </Link>
        </>
      ) : (
        m.admin_course_price_no_vat()
      )}
    </p>
  );
}

/**
 * Places and prices. A price is asked for each number of days a week the
 * class days allow: one for a single class or one class day, two for two.
 * Each says whether it includes VAT, after the seller details. Says what
 * changing them means once the course has bookings.
 */
function SpotsAndPrices(props: {
  bookingCount: number;
  control: CourseFormControl;
  locale: Locale;
  priceVat: SellerVat | null;
}) {
  const [format, sessions] = useWatch({ control: props.control, name: ["format", "sessions"] });
  const count = activeSessions({ format, sessions }).length;
  const unit = priceUnit({ locale: props.locale, vat: props.priceVat });
  return (
    <Fieldset legend={m.admin_course_spots_and_prices()}>
      {props.bookingCount > 0 ? (
        <p className="rounded-lg border border-primary/60 bg-primary/10 p-4 text-sm" role="note">
          {m.admin_course_has_bookings({ count: props.bookingCount })}
        </p>
      ) : null}
      <NumberField
        control={props.control}
        hint={m.admin_course_spots_hint()}
        label={m.admin_course_spots()}
        name="spotsPerSession"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: count }, (_, index) => (
          <NumberField
            control={props.control}
            hint={count > 1 && index === count - 1 ? m.admin_course_price_hint() : null}
            key={index}
            label={priceLabelFor({ daysPerWeek: index + 1, format, unit })}
            name={`prices.${index}`}
          />
        ))}
      </div>
      <PriceVatHint vat={props.priceVat} />
    </Fieldset>
  );
}

/**
 * English, for visitors who read the site in English. All of it is
 * optional: whatever is left empty shows the Swedish text instead.
 */
function EnglishFields(props: { control: CourseFormControl; startsOpen: boolean }) {
  const [format, sessions] = useWatch({ control: props.control, name: ["format", "sessions"] });
  return (
    <details className="rounded-lg border border-border p-4 sm:p-6" open={props.startsOpen}>
      <summary className="cursor-pointer font-display text-xl uppercase">
        {m.admin_course_english()}
      </summary>
      <div className="mt-4 space-y-4">
        <p className="text-sm text-muted-foreground">{m.admin_course_english_hint()}</p>
        <TextField
          control={props.control}
          hint={null}
          label={m.admin_course_title_en()}
          multiline={false}
          name="titleEn"
        />
        <TextField
          control={props.control}
          hint={null}
          label={m.admin_course_summary_en()}
          multiline
          name="summaryEn"
        />
        {activeSessions({ format, sessions }).map((session, index) => (
          <FormField
            control={props.control}
            key={session.id}
            name={`sessions.${index}.noteEn`}
            render={(field) => (
              <FormItem>
                <FormLabel>
                  {format === "single"
                    ? m.admin_course_note_en()
                    : m.admin_course_note_en_day({ days: weekdayPlural(session.weekday) })}
                </FormLabel>
                <FormControl>
                  <Input className={INPUT} {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </details>
  );
}

/** Why the course wasn't saved, when the reason isn't one input's. */
function SaveProblem(props: { control: CourseFormControl }) {
  const formState = useFormState({ control: props.control });
  const message = formState.errors.root?.message;
  if (!message) {
    return null;
  }
  return (
    <p
      className="rounded-lg border border-destructive/60 bg-destructive/10 p-4 text-sm"
      role="alert"
    >
      {message}
    </p>
  );
}

function hasEnglish(values: CourseFormValues) {
  return [
    values.titleEn,
    values.summaryEn,
    ...values.sessions.map((session) => session.noteEn),
  ].some((text) => text.trim() !== "");
}

/**
 * Create or edit a course, written for someone who isn't technical: a round
 * of weeks or a single class, in Swedish (English is optional and falls back
 * to it), with the weekday following the start date, the end time following
 * the start time, a price per number of days a week the class days allow,
 * each status saying what it does, and the course's card as visitors will
 * see it beside the form. The course's address is never typed: the backend
 * makes it from the title and start year, holds it once the course is
 * published, and redirects the old one when a published course is renamed.
 *
 * Every problem shows on its own input and the first one gets the focus;
 * what the backend refuses shows above the button, and nothing typed is
 * lost. A new course's unsaved edits are kept as a draft under `draftKey`
 * and filled back in next time, with a note and "Börja om"; leaving an
 * existing course with unsaved edits asks first, and so does saving a
 * course that is live (see `live` below). Takes the save flow as a prop so tests
 * render it without Convex.
 *
 * @internal Exported for tests.
 */
export function CourseFormView(props: {
  /** How many bookings (unpaid and paid) the course has; `0` for a new one. */
  bookingCount: number;
  defaultValues: CourseFormValues;
  /** A new course's draft key (`newCourseDraftKey`); `null` for an existing course, which asks before leaving instead. */
  draftKey: string | null;
  locale: Locale;
  onSave: (course: CourseInput) => Promise<void>;
  /** The seller's VAT setting, which the price labels follow; `null` until the details are saved. */
  priceVat: SellerVat | null;
  submitLabel: string;
  /** Offer the "fill in test data" button: a new course on local dev and previews only. */
  testData: boolean;
}) {
  const form = useStandardForm({
    defaultValues: props.defaultValues,
    schema: courseFormSchema(),
    // A new course keeps a draft; an existing one asks before its edits
    // are left, since a draft filled in over newer saved data would be wrong.
    unsaved: props.draftKey === null ? "prompt" : { draft: props.draftKey, omit: [] },
  });
  const handle: CourseFormHandle = {
    control: form.control,
    getValues: form.getValues,
    setValue: form.setValue,
  };
  const control = form.control;
  // Saving asks first when the course as saved, before this edit, is live:
  // `open` or `full`, so visitors see it. Drafts and closed courses save
  // straight away, and so does a draft switched to open here (going live
  // is what the status choice says it does). A new course always starts as
  // a draft, so creating one never asks.
  const live = props.defaultValues.status === "open" || props.defaultValues.status === "full";

  return (
    <Ask
      renderModal={(question) => (
        <AlertDialog
          onOpenChange={(open) => {
            if (!open) {
              question.answer(false);
            }
          }}
          open={question.open}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{m.admin_live_save_title()}</AlertDialogTitle>
              <AlertDialogDescription>
                {m.admin_live_save_description()}
                {props.bookingCount > 0
                  ? ` ${m.admin_live_save_booked({ count: props.bookingCount })}`
                  : null}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{m.admin_live_save_cancel()}</AlertDialogCancel>
              <AlertDialogAction onClick={() => question.answer(true)}>
                {m.admin_live_save_confirm()}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    >
      {(ask) => (
        <Form
          confirm={live ? () => ask() : null}
          form={form}
          handleSubmit={async (course) => {
            await props.onSave(course).catch((error) => {
              form.setError("root", {
                message: error instanceof Error ? error.message : m.admin_save_failed(),
                type: "server",
              });
            });
          }}
        >
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
            <div className="space-y-6">
              {form.draft?.restored ? <DraftNote onStartOver={form.draft.clear} /> : null}
              {props.testData ? (
                <TestDataButton
                  hint={m.test_data_hint()}
                  onFill={() => {
                    // Loaded on the press, so production never fetches the test data.
                    void loadTestData().then((testData) => {
                      form.reset(testData.testCourseFormValues(Date.now()), {
                        keepDefaultValues: true,
                      });
                    });
                  }}
                />
              ) : null}
              <FormatChoice control={control} />
              <Fieldset legend={m.admin_course_basics()}>
                <TextField
                  control={control}
                  hint={m.admin_course_title_hint()}
                  label={m.admin_course_title()}
                  multiline={false}
                  name="titleSv"
                />
                <TextField
                  control={control}
                  hint={m.admin_course_summary_hint()}
                  label={m.admin_course_summary()}
                  multiline
                  name="summarySv"
                />
                <FormField
                  control={control}
                  name="kind"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.admin_course_kind()}</FormLabel>
                      <FormControl>
                        <NativeSelect className={SELECT} {...field.field}>
                          {COURSE_KINDS.map((kind) => (
                            <NativeSelectOption key={kind} value={kind}>
                              {courseKindLabel(kind)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </FormControl>
                      <FormDescription>{m.admin_course_kind_hint()}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Fieldset>
              <WhenFields form={handle} locale={props.locale} />
              <SpotsAndPrices
                bookingCount={props.bookingCount}
                control={control}
                locale={props.locale}
                priceVat={props.priceVat}
              />
              <Fieldset legend={m.admin_course_venue()}>
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField
                    control={control}
                    hint={null}
                    label={m.admin_course_venue_name()}
                    multiline={false}
                    name="venueName"
                  />
                  <TextField
                    control={control}
                    hint={null}
                    label={m.admin_course_venue_address()}
                    multiline={false}
                    name="venueAddress"
                  />
                  <TextField
                    control={control}
                    hint={null}
                    label={m.admin_course_venue_city()}
                    multiline={false}
                    name="venueCity"
                  />
                </div>
              </Fieldset>
              <EnglishFields
                control={control}
                // Open when there is English to see: saved, or in a restored draft.
                startsOpen={
                  hasEnglish(props.defaultValues) ||
                  (form.draft?.restored === true && hasEnglish(form.getValues()))
                }
              />
              <Fieldset legend={m.admin_course_status()}>
                <StatusChoice control={control} />
              </Fieldset>
            </div>
            <aside className="space-y-3 lg:sticky lg:top-6">
              <h2 className="font-display text-xl uppercase">{m.admin_course_preview()}</h2>
              <p className="text-sm text-muted-foreground">{m.admin_course_preview_hint()}</p>
              <CoursePreview control={control} locale={props.locale} />
            </aside>
          </div>
          <div className="mt-6 space-y-4">
            <SaveProblem control={control} />
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton className="h-12 px-8 text-base" size="lg">
                {props.submitLabel}
              </SubmitButton>
              <Link
                className={buttonVariants({ className: "h-12", size: "lg", variant: "ghost" })}
                to="/admin/courses"
              >
                {m.admin_cancel()}
              </Link>
            </div>
          </div>
        </Form>
      )}
    </Ask>
  );
}
