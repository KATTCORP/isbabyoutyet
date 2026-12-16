import type { Doc, Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { OfferingKind } from "@marvetta/backend/convex/validators";
import { addDays, toLocalDate, toZonedParts } from "@marvetta/backend/src/zonedTime";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { cn } from "cn";
import { CalendarPlusIcon, LockIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { Controller, useFieldArray, useFormState } from "react-hook-form";
import { z } from "zod";

import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { FormSection } from "@/components/manage/offerings/offering-form";
import { formatLocalDate, formatTime } from "@/lib/format";
import { m } from "@/paraglide/messages";

/** A row of the add form: a local date and start time. */
type SessionDraft = { date: string; time: string };

/** A dated session to add, on the studio's clock. */
export type NewSession = { localDate: string; startLocal: string };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function addSessionsSchema() {
  return z.object({
    rows: z
      .array(
        z.object({
          date: z.string().regex(DATE_PATTERN, m.offering_validation_date()),
          time: z.string().regex(TIME_PATTERN, m.offering_validation_time()),
        }),
      )
      .min(1),
  });
}

/**
 * The first date to suggest: a week after the last session, or tomorrow.
 *
 * @internal exported for tests
 */
export function nextSessionDefault(opts: {
  now: number;
  sessions: Array<Doc<"sessions">>;
  timeZone: string;
}): SessionDraft {
  const last = opts.sessions.at(-1);
  if (!last) {
    return {
      date: addDays({ date: toLocalDate(opts.now, opts.timeZone), days: 1 }),
      time: "18:00",
    };
  }
  const parts = toZonedParts(last.startsAt, last.timeZone);
  const date = addDays({ date: parts.date, days: 7 });
  const tomorrow = addDays({ date: toLocalDate(opts.now, opts.timeZone), days: 1 });
  return { date: date < tomorrow ? tomorrow : date, time: parts.time };
}

type OfferingSessionsProps = {
  kind: OfferingKind;
  now: number;
  onAdd: (sessions: Array<NewSession>) => Promise<void>;
  onRemove: (sessionId: Id<"sessions">) => void;
  removing: boolean;
  /** A course's every session; the upcoming ones otherwise. */
  sessions: Array<Doc<"sessions">>;
  timeZone: string;
};

/**
 * An offering's dated sessions. A class's come from its weekly rule and
 * are listed read-only; a course's and PT's are added by date (several at
 * once, a week apart by default) and removed while nobody has booked.
 *
 * @internal
 */
export function OfferingSessions(props: OfferingSessionsProps) {
  if (props.kind === "class") {
    const upcoming = props.sessions.slice(0, 8);
    return (
      <FormSection title={m.offering_section_generated()}>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">{m.offering_generated_none()}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {upcoming.map((session) => (
              <li
                className={cn(
                  "flex items-center gap-2 rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-xs",
                  session.status === "cancelled" && "line-through opacity-60",
                )}
                key={session._id}
              >
                <span className="font-medium">
                  {formatLocalDate({ date: session.localDate, style: "medium" })}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {m.fill_count({ booked: session.bookedCount, capacity: session.capacity })}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">{m.offering_generated_hint()}</p>
      </FormSection>
    );
  }

  return (
    <FormSection
      title={props.kind === "course" ? m.offering_section_dates() : m.offering_section_slots()}
    >
      {props.sessions.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
          <CalendarPlusIcon className="size-5 shrink-0 text-studio" />
          {props.kind === "course" ? m.offering_dates_none() : m.offering_slots_none()}
        </div>
      ) : (
        <ol className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-background">
          {props.sessions.map((session, index) => (
            <SessionLine
              index={props.kind === "course" ? index + 1 : null}
              key={session._id}
              now={props.now}
              onRemove={props.onRemove}
              removing={props.removing}
              session={session}
            />
          ))}
        </ol>
      )}
      <AddSessionsForm
        initial={nextSessionDefault({
          now: props.now,
          sessions: props.sessions,
          timeZone: props.timeZone,
        })}
        kind={props.kind}
        onAdd={props.onAdd}
      />
    </FormSection>
  );
}

function SessionLine(props: {
  index: number | null;
  now: number;
  onRemove: (sessionId: Id<"sessions">) => void;
  removing: boolean;
  session: Doc<"sessions">;
}) {
  const session = props.session;
  const past = session.startsAt <= props.now;
  const cancelled = session.status === "cancelled";
  const taken = session.bookedCount > 0 || session.waitlistCount > 0;
  return (
    <li
      className={cn("flex items-center gap-3 px-4 py-2.5 text-sm", past && "text-muted-foreground")}
    >
      {props.index === null ? null : (
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">
          {props.index}
        </span>
      )}
      <span className={cn("flex-1 font-medium", cancelled && "line-through")}>
        {formatLocalDate({ date: session.localDate, style: "medium" })}
        <span className="ml-2 font-normal text-muted-foreground tabular-nums">
          {formatTime({ at: session.startsAt, timeZone: session.timeZone })}
        </span>
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {cancelled
          ? m.session_cancelled()
          : past
            ? m.offering_session_done()
            : m.fill_count({ booked: session.bookedCount, capacity: session.capacity })}
      </span>
      {past || cancelled ? (
        <span className="size-7" />
      ) : taken ? (
        <span
          aria-label={m.offering_session_booked_hint()}
          className="flex size-7 items-center justify-center text-muted-foreground/70"
          role="img"
          title={m.offering_session_booked_hint()}
        >
          <LockIcon className="size-3.5" />
        </span>
      ) : (
        <Button
          aria-label={m.offering_remove_session({
            date: formatLocalDate({ date: session.localDate, style: "medium" }),
          })}
          disabled={props.removing}
          onClick={() => {
            props.onRemove(session._id);
          }}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Trash2Icon />
        </Button>
      )}
    </li>
  );
}

function AddSessionsForm(props: {
  initial: SessionDraft;
  kind: OfferingKind;
  onAdd: (sessions: Array<NewSession>) => Promise<void>;
}) {
  const form = useZodForm({
    defaultValues: { rows: [props.initial] },
    schema: addSessionsSchema(),
  });
  const rows = useFieldArray({ control: form.control, name: "rows" });
  const errors = useFormState({ control: form.control, name: "rows" }).errors.rows;

  return (
    <Form
      form={form}
      handleSubmit={async (values) => {
        await props.onAdd(
          values.rows.map((row) => ({ localDate: row.date, startLocal: row.time })),
        );
        const last = values.rows.at(-1) ?? props.initial;
        form.reset({ rows: [{ date: addDays({ date: last.date, days: 7 }), time: last.time }] });
      }}
    >
      <div className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4">
        <p className="text-sm font-medium">
          {props.kind === "course" ? m.offering_add_dates() : m.offering_add_slots()}
        </p>
        <ul className="flex flex-col gap-2">
          {rows.fields.map((row, index) => (
            <li className="flex items-center gap-2" key={row.id}>
              <Controller
                control={form.control}
                name={`rows.${index}.date`}
                render={(field) => (
                  <Input
                    aria-invalid={field.fieldState.invalid}
                    aria-label={m.offering_date_label()}
                    className="w-auto flex-1 bg-background tabular-nums"
                    type="date"
                    {...field.field}
                  />
                )}
              />
              <Controller
                control={form.control}
                name={`rows.${index}.time`}
                render={(field) => (
                  <Input
                    aria-invalid={field.fieldState.invalid}
                    aria-label={m.offering_time_label()}
                    className="w-28 bg-background tabular-nums"
                    type="time"
                    {...field.field}
                  />
                )}
              />
              <Button
                aria-label={m.offering_remove_row()}
                disabled={rows.fields.length === 1}
                onClick={() => {
                  rows.remove(index);
                }}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
        {errors ? (
          <p className="text-sm text-destructive" role="alert">
            {m.offering_validation_dates()}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            onClick={() => {
              const last = form.getValues("rows").at(-1) ?? props.initial;
              rows.append({
                date: DATE_PATTERN.test(last.date)
                  ? addDays({ date: last.date, days: 7 })
                  : props.initial.date,
                time: last.time,
              });
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            <PlusIcon />
            {m.offering_add_row()}
          </Button>
          <SubmitButton size="sm" variant="outline">
            {m.offering_add_submit({ count: rows.fields.length })}
          </SubmitButton>
        </div>
      </div>
    </Form>
  );
}
