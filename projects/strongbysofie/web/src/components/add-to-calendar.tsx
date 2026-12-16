import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { courseCalendarPath, googleCalendarSessionUrl } from "@/lib/calendar";
import { weekdayPlural } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type AddToCalendarProps = {
  /** Styles the `<details>`; designs style its parts with descendant selectors. */
  readonly className: string | undefined;
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/**
 * "Lägg till i kalendern": a native disclosure with the course's `.ics` file
 * (Apple, Outlook, …) and one Google Calendar link per session day, each
 * repeating weekly for the whole course.
 */
export function AddToCalendar(props: AddToCalendarProps) {
  return (
    <details className={props.className} data-add-to-calendar="">
      <summary>{m.calendar_add()}</summary>
      <ul>
        <li>
          <a href={courseCalendarPath(props.course)}>{m.calendar_ics()}</a>
        </li>
        {props.course.sessions.map((session) => (
          <li key={session.id}>
            <a
              href={googleCalendarSessionUrl(props.course, { locale: props.locale, session })}
              rel="noopener"
              target="_blank"
            >
              {m.calendar_google_session({ weekday: weekdayPlural(session.weekday) })}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
