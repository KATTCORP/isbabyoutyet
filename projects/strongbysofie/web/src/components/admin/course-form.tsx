import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { CourseKind, Weekday } from "@strongbysofie/backend/src/courses";
import {
  COURSE_KINDS,
  COURSE_STATUSES,
  SLUG_PATTERN,
  TIME_PATTERN,
  WEEKDAYS,
  isIsoDate,
} from "@strongbysofie/backend/src/courseRules";
import type { CourseFields, CourseStatus } from "@strongbysofie/backend/src/courseRules";
import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { Textarea } from "@workspace/ui/components/textarea";
import type { FunctionArgs } from "convex/server";
import type { ReactNode } from "react";
import { useFieldArray } from "react-hook-form";
import type { Control } from "react-hook-form";
import { z } from "zod";

import { courseStatusAdminLabel } from "@/components/admin/course-status-badge";
import { Form, FormGuardProvider, SubmitButton, useFormGuard, useZodForm } from "@/components/Form";
import { courseKindLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";

const weekdayNames = {
  1: m.weekday_1,
  2: m.weekday_2,
  3: m.weekday_3,
  4: m.weekday_4,
  5: m.weekday_5,
  6: m.weekday_6,
  7: m.weekday_7,
} as const satisfies Record<Weekday, () => string>;

/** What a saved form hands `courses.create` / `courses.update`. */
export type CourseInput = FunctionArgs<typeof api.courses.create>["course"];

/** The course form's control: its input values, parsed into a {@link CourseInput}. */
type CourseFormControl = Control<CourseFormValues, unknown, CourseInput>;

/** One editable session row. Both notes empty means no note. */
type SessionRow = {
  endTime: string;
  id: string;
  noteEn: string;
  noteSv: string;
  startTime: string;
  weekday: Weekday;
};

/** One editable price row; numbers stay text until the form parses them. */
type PriceRow = {
  amountSek: string;
  sessionsPerWeek: string;
};

/** What the course form edits, as the inputs hold it. */
export type CourseFormValues = {
  kind: CourseKind;
  prices: Array<PriceRow>;
  sessions: Array<SessionRow>;
  slug: string;
  /** Not an input yet: the course's limit per session day is carried through a save unchanged. */
  spotsPerSession: number | null;
  startDate: string;
  status: CourseStatus;
  summaryEn: string;
  summarySv: string;
  titleEn: string;
  titleSv: string;
  venueAddress: string;
  venueCity: string;
  venueName: string;
  weeks: string;
};

/** A new session's id: short, random, never shown. Bookings will point at it. */
function newSessionId() {
  return crypto.randomUUID().slice(0, 8);
}

function newSessionRow(): SessionRow {
  return {
    endTime: "11:00",
    id: newSessionId(),
    noteEn: "",
    noteSv: "",
    startTime: "10:00",
    weekday: 2,
  };
}

/** The form's starting values: `course`'s, or a blank course at Malmö Muay Thai. */
export function courseFormValues(course: CourseFields | null): CourseFormValues {
  if (course === null) {
    return {
      kind: "mammatraning",
      prices: [{ amountSek: "", sessionsPerWeek: "1" }],
      sessions: [newSessionRow()],
      slug: "",
      spotsPerSession: null,
      startDate: "",
      status: "draft",
      summaryEn: "",
      summarySv: "",
      titleEn: "",
      titleSv: "",
      venueAddress: "Barkgatan 9",
      venueCity: "Malmö",
      venueName: "Malmö Muay Thai",
      weeks: "6",
    };
  }
  return {
    kind: course.kind,
    prices: course.prices.map((price) => ({
      amountSek: String(price.amountSek),
      sessionsPerWeek: String(price.sessionsPerWeek),
    })),
    sessions: course.sessions.map((session) => ({
      endTime: session.endTime,
      id: session.id,
      noteEn: session.note?.en ?? "",
      noteSv: session.note?.sv ?? "",
      startTime: session.startTime,
      weekday: session.weekday,
    })),
    slug: course.slug,
    spotsPerSession: course.spotsPerSession,
    startDate: course.startDate,
    status: course.status,
    summaryEn: course.summary.en,
    summarySv: course.summary.sv,
    titleEn: course.title.en,
    titleSv: course.title.sv,
    venueAddress: course.venue.address,
    venueCity: course.venue.city,
    venueName: course.venue.name,
    weeks: String(course.weeks),
  };
}

function requiredText() {
  return z.string().trim().min(1, m.admin_validation_required());
}

function wholeNumber(opts: { min: number }) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, m.admin_validation_whole_number())
    .transform(Number)
    .refine((value) => value >= opts.min, m.admin_validation_whole_number());
}

function time() {
  return z.string().regex(TIME_PATTERN, m.admin_validation_time());
}

function courseFormSchema() {
  const session = z
    .object({
      endTime: time(),
      id: z.string(),
      noteEn: z.string().trim(),
      noteSv: z.string().trim(),
      startTime: time(),
      weekday: z.literal(WEEKDAYS),
    })
    .refine((row) => row.startTime < row.endTime, {
      message: m.admin_validation_end_after_start(),
      path: ["endTime"],
    })
    .refine((row) => (row.noteSv === "") === (row.noteEn === ""), {
      message: m.admin_validation_note_both_languages(),
      path: ["noteEn"],
    });
  const price = z.object({
    amountSek: wholeNumber({ min: 0 }),
    sessionsPerWeek: wholeNumber({ min: 1 }),
  });
  return z
    .object({
      kind: z.enum(COURSE_KINDS),
      prices: z.array(price).min(1, m.admin_problem_prices_empty()),
      sessions: z.array(session).min(1, m.admin_problem_sessions_empty()),
      slug: z.string().trim().regex(SLUG_PATTERN, m.admin_problem_slug_invalid()),
      spotsPerSession: z.number().nullable(),
      startDate: z.string().refine(isIsoDate, m.admin_problem_start_date_invalid()),
      status: z.enum(COURSE_STATUSES),
      summaryEn: requiredText(),
      summarySv: requiredText(),
      titleEn: requiredText(),
      titleSv: requiredText(),
      venueAddress: requiredText(),
      venueCity: requiredText(),
      venueName: requiredText(),
      weeks: wholeNumber({ min: 1 }),
    })
    .transform((values): CourseInput => ({
      kind: values.kind,
      prices: values.prices,
      sessions: values.sessions.map((row) => ({
        endTime: row.endTime,
        id: row.id,
        note: row.noteSv === "" ? null : { en: row.noteEn, sv: row.noteSv },
        startTime: row.startTime,
        weekday: row.weekday,
      })),
      slug: values.slug,
      spotsPerSession: values.spotsPerSession,
      startDate: values.startDate,
      status: values.status,
      summary: { en: values.summaryEn, sv: values.summarySv },
      title: { en: values.titleEn, sv: values.titleSv },
      venue: { address: values.venueAddress, city: values.venueCity, name: values.venueName },
      weeks: values.weeks,
    }));
}

type TextFieldName =
  | "slug"
  | "summaryEn"
  | "summarySv"
  | "titleEn"
  | "titleSv"
  | "venueAddress"
  | "venueCity"
  | "venueName"
  | "weeks";

function TextField(props: {
  control: CourseFormControl;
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
            {props.multiline ? <Textarea rows={3} {...field.field} /> : <Input {...field.field} />}
          </FormControl>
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

function SessionRows(props: { control: CourseFormControl }) {
  const rows = useFieldArray({ control: props.control, keyName: "key", name: "sessions" });
  return (
    <Fieldset legend={m.admin_course_sessions()}>
      {rows.fields.map((row, index) => (
        <div className="grid gap-3 border-b border-border pb-4 sm:grid-cols-4" key={row.key}>
          <FormField
            control={props.control}
            name={`sessions.${index}.weekday`}
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_course_weekday()}</FormLabel>
                <FormControl>
                  <NativeSelect
                    className="w-full"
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
                        {weekdayNames[weekday]()}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={props.control}
            name={`sessions.${index}.startTime`}
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_course_start_time()}</FormLabel>
                <FormControl>
                  <Input inputMode="numeric" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={props.control}
            name={`sessions.${index}.endTime`}
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_course_end_time()}</FormLabel>
                <FormControl>
                  <Input inputMode="numeric" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex items-end">
            <Button
              className="w-full"
              disabled={rows.fields.length === 1}
              onClick={() => {
                rows.remove(index);
              }}
              type="button"
              variant="outline"
            >
              {m.admin_course_remove_session()}
            </Button>
          </div>
          <FormField
            control={props.control}
            name={`sessions.${index}.noteSv`}
            render={(field) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>{m.admin_course_note_sv()}</FormLabel>
                <FormControl>
                  <Input {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={props.control}
            name={`sessions.${index}.noteEn`}
            render={(field) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>{m.admin_course_note_en()}</FormLabel>
                <FormControl>
                  <Input {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      ))}
      <Button
        onClick={() => {
          rows.append(newSessionRow());
        }}
        type="button"
        variant="secondary"
      >
        {m.admin_course_add_session()}
      </Button>
    </Fieldset>
  );
}

function PriceRows(props: { control: CourseFormControl }) {
  const rows = useFieldArray({ control: props.control, keyName: "key", name: "prices" });
  return (
    <Fieldset legend={m.admin_course_prices()}>
      {rows.fields.map((row, index) => (
        <div className="grid gap-3 sm:grid-cols-3" key={row.key}>
          <FormField
            control={props.control}
            name={`prices.${index}.sessionsPerWeek`}
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_course_sessions_per_week()}</FormLabel>
                <FormControl>
                  <Input inputMode="numeric" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={props.control}
            name={`prices.${index}.amountSek`}
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_course_amount_sek()}</FormLabel>
                <FormControl>
                  <Input inputMode="numeric" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex items-end">
            <Button
              className="w-full"
              disabled={rows.fields.length === 1}
              onClick={() => {
                rows.remove(index);
              }}
              type="button"
              variant="outline"
            >
              {m.admin_course_remove_price()}
            </Button>
          </div>
        </div>
      ))}
      <Button
        onClick={() => {
          rows.append({ amountSek: "", sessionsPerWeek: String(rows.fields.length + 1) });
        }}
        type="button"
        variant="secondary"
      >
        {m.admin_course_add_price()}
      </Button>
    </Fieldset>
  );
}

/**
 * Create or edit a course: both languages' title and summary, kind, status,
 * slug, dates, venue, session rows and price rows. Leaving with unsaved edits
 * asks first. Takes the save flow as a prop so tests render it without
 * Convex.
 *
 * @internal Exported for tests.
 */
export function CourseFormView(props: {
  defaultValues: CourseFormValues;
  onSave: (course: CourseInput) => Promise<void>;
  submitLabel: string;
}) {
  const guard = useFormGuard(null);
  const form = useZodForm({ defaultValues: props.defaultValues, schema: courseFormSchema() });
  const control = form.control;

  return (
    <FormGuardProvider guard={guard}>
      <Form form={form} handleSubmit={props.onSave}>
        <div className="space-y-6">
          <Fieldset legend={m.admin_course_basics()}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={control}
                label={m.admin_course_title_sv()}
                multiline={false}
                name="titleSv"
              />
              <TextField
                control={control}
                label={m.admin_course_title_en()}
                multiline={false}
                name="titleEn"
              />
              <TextField
                control={control}
                label={m.admin_course_summary_sv()}
                multiline
                name="summarySv"
              />
              <TextField
                control={control}
                label={m.admin_course_summary_en()}
                multiline
                name="summaryEn"
              />
              <FormField
                control={control}
                name="kind"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.admin_course_kind()}</FormLabel>
                    <FormControl>
                      <NativeSelect className="w-full" {...field.field}>
                        {COURSE_KINDS.map((kind) => (
                          <NativeSelectOption key={kind} value={kind}>
                            {courseKindLabel(kind)}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={control}
                name="status"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.admin_course_status()}</FormLabel>
                    <FormControl>
                      <NativeSelect className="w-full" {...field.field}>
                        {COURSE_STATUSES.map((status) => (
                          <NativeSelectOption key={status} value={status}>
                            {courseStatusAdminLabel(status)}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <TextField
                control={control}
                label={m.admin_course_slug()}
                multiline={false}
                name="slug"
              />
              <FormField
                control={control}
                name="startDate"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.admin_course_start_date()}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field.field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <TextField
                control={control}
                label={m.admin_course_weeks()}
                multiline={false}
                name="weeks"
              />
            </div>
          </Fieldset>
          <Fieldset legend={m.admin_course_venue()}>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                control={control}
                label={m.admin_course_venue_name()}
                multiline={false}
                name="venueName"
              />
              <TextField
                control={control}
                label={m.admin_course_venue_address()}
                multiline={false}
                name="venueAddress"
              />
              <TextField
                control={control}
                label={m.admin_course_venue_city()}
                multiline={false}
                name="venueCity"
              />
            </div>
          </Fieldset>
          <SessionRows control={control} />
          <PriceRows control={control} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton size="lg">{props.submitLabel}</SubmitButton>
            <Link className={buttonVariants({ size: "lg", variant: "ghost" })} to="/admin">
              {m.admin_cancel()}
            </Link>
          </div>
        </div>
      </Form>
    </FormGuardProvider>
  );
}
