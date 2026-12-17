import { COURSE_KINDS, COURSE_STATUSES, WEEKDAYS } from "@strongbysofie/backend/src/courseRules";
import type { CourseStatus } from "@strongbysofie/backend/src/courseRules";
import type { Weekday } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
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

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { CoursePreview } from "@/components/admin/course-preview";
import { courseStatusAdminLabel } from "@/components/admin/course-status-badge";
import { Form, FormGuardProvider, SubmitButton, useFormGuard, useZodForm } from "@/components/Form";
import { TestDataButton } from "@/components/test-data-button";
import { dayLabel } from "@/lib/admin-bookings";
import {
  activeSessions,
  chosenVenue,
  courseFormIssues,
  courseInput,
  endTimeFollowing,
  newSessionRow,
  startDayMismatch,
  weekdayOfDate,
} from "@/lib/course-form";
import type { CourseFormValues, CourseFormat, CourseInput, VenueOption } from "@/lib/course-form";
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

type TextFieldName = "summaryEn" | "summarySv" | "titleEn" | "titleSv";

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
        className="mt-1 size-5 shrink-0 accent-(--blush)"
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

function priceLabelFor(opts: { daysPerWeek: number; format: CourseFormat }) {
  if (opts.format === "single") {
    return m.admin_course_price_single();
  }
  return opts.daysPerWeek === 1
    ? m.admin_course_price_one_day()
    : m.admin_course_price_days({ count: opts.daysPerWeek });
}

/**
 * Places and prices. A price is asked for each number of days a week the
 * class days allow: one for a single class or one class day, two for two.
 * Says what changing them means once the course has bookings.
 */
function SpotsAndPrices(props: { bookingCount: number; control: CourseFormControl }) {
  const [format, sessions] = useWatch({ control: props.control, name: ["format", "sessions"] });
  const count = activeSessions({ format, sessions }).length;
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
            label={priceLabelFor({ daysPerWeek: index + 1, format })}
            name={`prices.${index}`}
          />
        ))}
      </div>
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

/** A venue as one line: "Malmö Muay Thai, Barkgatan 9, Malmö". */
function venueLabel(venue: VenueOption) {
  return m.admin_course_venue_line({ address: venue.address, city: venue.city, name: venue.name });
}

/**
 * Where the course is. Venues are entered once under "Platser" and shared,
 * so there is nothing to type here: with one venue it is shown as text and
 * used, with several a select starts at the course's venue (the default for
 * a new course), and with none the form says to add one first.
 */
function VenueField(props: { control: CourseFormControl; venues: ReadonlyArray<VenueOption> }) {
  const only = props.venues.length === 1 ? props.venues[0] : undefined;
  if (props.venues.length === 0) {
    return (
      <p className="text-sm" data-venue-missing="" role="note">
        {m.admin_course_venue_none()}{" "}
        <Link className={TEXT_LINK} to="/admin/venues">
          {m.admin_course_venue_manage()}
        </Link>
      </p>
    );
  }
  if (only !== undefined) {
    return (
      <div className="space-y-1" data-venue-only="">
        <p className="font-semibold">{only.name}</p>
        <p>{m.admin_course_venue_address_line({ address: only.address, city: only.city })}</p>
        <p className="pt-1 text-sm text-muted-foreground">
          {m.admin_course_venue_only_hint()}{" "}
          <Link className={TEXT_LINK} to="/admin/venues">
            {m.admin_course_venue_manage()}
          </Link>
        </p>
      </div>
    );
  }
  return (
    <FormField
      control={props.control}
      name="venueId"
      render={(field) => (
        <FormItem>
          <FormLabel>{m.admin_course_venue_select()}</FormLabel>
          <FormControl>
            <NativeSelect
              className={SELECT}
              name={field.field.name}
              onBlur={field.field.onBlur}
              onChange={(event) => {
                const picked = props.venues.find((venue) => venue._id === event.target.value);
                field.field.onChange(picked?._id ?? null);
              }}
              ref={field.field.ref}
              value={chosenVenue(field.field.value, props.venues)?._id ?? ""}
            >
              {props.venues.map((venue) => (
                <NativeSelectOption key={venue._id} value={venue._id}>
                  {venue.isDefault
                    ? m.admin_course_venue_default_option({ venue: venueLabel(venue) })
                    : venueLabel(venue)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </FormControl>
          <FormDescription>
            {m.admin_course_venue_select_hint()}{" "}
            <Link className={TEXT_LINK} to="/admin/venues">
              {m.admin_course_venue_manage()}
            </Link>
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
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
 * lost. Leaving with unsaved edits asks first. Takes the save flow as a
 * prop so tests render it without Convex.
 *
 * @internal Exported for tests.
 */
export function CourseFormView(props: {
  /** How many bookings (unpaid and paid) the course has; `0` for a new one. */
  bookingCount: number;
  defaultValues: CourseFormValues;
  locale: Locale;
  onSave: (course: CourseInput) => Promise<void>;
  submitLabel: string;
  /** Offer the "fill in test data" button: a new course on local dev and previews only. */
  testData: boolean;
  /** Every venue (`venues.list`), the default first. */
  venues: ReadonlyArray<VenueOption>;
}) {
  const guard = useFormGuard(null);
  const form = useZodForm({ defaultValues: props.defaultValues, schema: courseFormSchema() });
  const handle: CourseFormHandle = {
    control: form.control,
    getValues: form.getValues,
    setValue: form.setValue,
  };
  const control = form.control;

  return (
    <FormGuardProvider guard={guard}>
      <Form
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
            <SpotsAndPrices bookingCount={props.bookingCount} control={control} />
            <Fieldset legend={m.admin_course_venue()}>
              <VenueField control={control} venues={props.venues} />
            </Fieldset>
            <EnglishFields control={control} startsOpen={hasEnglish(props.defaultValues)} />
            <Fieldset legend={m.admin_course_status()}>
              <StatusChoice control={control} />
            </Fieldset>
          </div>
          <aside className="space-y-3 lg:sticky lg:top-6">
            <h2 className="font-display text-xl uppercase">{m.admin_course_preview()}</h2>
            <p className="text-sm text-muted-foreground">{m.admin_course_preview_hint()}</p>
            <CoursePreview control={control} locale={props.locale} venues={props.venues} />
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
    </FormGuardProvider>
  );
}
