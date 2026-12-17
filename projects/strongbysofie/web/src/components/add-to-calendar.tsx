import { calendarFilePath, googleCalendarPath } from "@strongbysofie/backend/src/calendarLinks";
import type { CourseSession } from "@strongbysofie/backend/src/courses";
import { useId } from "react";

import { weekdayPlural } from "@/lib/course-format";
import { m } from "@/paraglide/messages";

type AddToCalendarProps = {
  /**
   * The days are a booking's: the `.ics` file then has only these
   * (`?sessions=`). Otherwise it is the whole course's.
   */
  readonly booked: boolean;
  /** Styles the wrapper; designs style its parts with descendant selectors. */
  readonly className: string | undefined;
  /** The session days to offer, each with its own Google Calendar link. */
  readonly sessions: ReadonlyArray<Pick<CourseSession, "id" | "weekday">>;
  readonly slug: string;
};

/** `useId()` (`«r1»`, `_r_1_`) as something both an id and a CSS dashed ident accept. */
function plainId(id: string) {
  return id.replaceAll(/[^\w-]/g, "");
}

/**
 * "Lägg till i kalendern": a button that opens a native popover (the
 * `popover` attribute, opened by `popovertarget`) with the `.ics` file
 * (Apple, Outlook, …) and one Google Calendar link per session day, each
 * repeating weekly for the whole course. The browser opens and closes it
 * (outside click, Escape) with no state of ours, and draws it in the top
 * layer, so it covers the page instead of pushing it down and no
 * `overflow` clips it. Each button is its own popover's anchor (CSS anchor
 * positioning), so the design can place the popover under it.
 *
 * Every link goes through the site's own routes
 * (`backend/src/calendarLinks.ts`), so a calendar always gets the course as
 * it is now, in the visitor's language.
 */
export function AddToCalendar(props: AddToCalendarProps) {
  const popoverId = `calendar-${plainId(useId())}`;
  // CSS anchor positioning: the popover is placed by the button that opens it.
  const anchor = `--${popoverId}`;
  const single = props.sessions.length === 1;
  const icsPath = calendarFilePath({
    courseRef: props.slug,
    locale: null,
    sessionIds: props.booked ? props.sessions.map((session) => session.id) : null,
  });
  return (
    <div className={props.className} data-add-to-calendar="">
      <button
        aria-controls={popoverId}
        popoverTarget={popoverId}
        style={{ anchorName: anchor }}
        type="button"
      >
        {m.calendar_add()}
      </button>
      <div id={popoverId} popover="auto" style={{ positionAnchor: anchor }}>
        <ul>
          <li>
            <a href={icsPath}>{m.calendar_ics()}</a>
          </li>
          {props.sessions.map((session) => (
            <li key={session.id}>
              <a
                href={googleCalendarPath({
                  courseRef: props.slug,
                  locale: null,
                  sessionId: session.id,
                })}
                rel="noopener"
                target="_blank"
              >
                {single
                  ? m.calendar_google()
                  : m.calendar_google_session({ weekday: weekdayPlural(session.weekday) })}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
