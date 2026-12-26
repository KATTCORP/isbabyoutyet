import type { ReactNode } from "react";

import { sessionDayLabel } from "@/lib/course-format";
import type { CourseSchedule, SessionDayInput } from "@/lib/course-format";
import type { Locale } from "@/paraglide/runtime";

type OneLineProps = {
  /** The parts of `text` that never split across lines, like a date or a Swish number. */
  readonly keep: ReadonlyArray<string>;
  readonly text: string;
};

/**
 * A sentence that wraps as usual, except inside the parts in `keep`. For a
 * date in the middle of a message; a short text of its own just takes
 * `whitespace-nowrap`.
 */
export function OneLine(props: OneLineProps): ReactNode {
  const first = props.keep
    .map((part) => ({ at: props.text.indexOf(part), part }))
    .filter((found) => found.at !== -1 && found.part !== "")
    .toSorted((a, b) => a.at - b.at)[0];
  if (first === undefined) {
    return props.text;
  }
  return (
    <>
      {props.text.slice(0, first.at)}
      <span className="whitespace-nowrap">{first.part}</span>
      <OneLine keep={props.keep} text={props.text.slice(first.at + first.part.length)} />
    </>
  );
}

/**
 * "29 december" of "tisdag 29 december"; "tisdagar" as it is. With the
 * weekday the date is too long for one line where a small phone has a button
 * beside it, so a line may break after the weekday.
 */
export function withoutWeekday(day: string) {
  return day.slice(day.indexOf(" ") + 1);
}

type SessionDayProps = {
  readonly course: CourseSchedule;
  readonly locale: Locale;
  readonly session: SessionDayInput["session"];
};

/**
 * "Tisdag 29 december 18:00–19:15" (`sessionDayLabel`): too long for one line
 * on a small phone, so it may break, but never inside the date or the time.
 */
export function SessionDay(props: SessionDayProps) {
  const label = sessionDayLabel(props.course, { locale: props.locale, session: props.session });
  const time = `${props.session.startTime}–${props.session.endTime}`;
  return (
    <span>
      <OneLine keep={[withoutWeekday(label.replace(time, "").trim()), time]} text={label} />
    </span>
  );
}
