import { calendarFilePath, googleCalendarPath } from "@strongbysofie/backend/src/calendarLinks";
import type { CourseSession } from "@strongbysofie/backend/src/courses";
import { cn } from "@workspace/ui/lib/utils";
import { useId } from "react";

import { QUIET_LINK } from "@/components/site-ui";
import { weekdayPlural } from "@/lib/course-format";
import { m } from "@/paraglide/messages";

type AddToCalendarProps = {
  /**
   * The days are a booking's: the `.ics` file then has only these
   * (`?sessions=`). Otherwise it is the whole course's.
   */
  readonly booked: boolean;
  /** Places the wrapper (its margin); the parts style themselves. */
  readonly className: string | undefined;
  /** The session days to offer, each with its own Google Calendar link. */
  readonly sessions: ReadonlyArray<Pick<CourseSession, "id" | "weekday">>;
  readonly slug: string;
};

/** The links on paper with an ink edge and a hard shadow, floating over the page in the top layer. */
const POPOVER =
  "inset-x-0 top-auto bottom-3 m-0 mx-auto w-max max-w-[min(22rem,calc(100vw-1.5rem))] border-2 border-ink bg-paper px-4 py-1 text-ink shadow-[0.3125rem_0.3125rem_0_var(--color-ink)] supports-[anchor-name:--a]:inset-auto supports-[anchor-name:--a]:mx-3 supports-[anchor-name:--a]:my-1.5 supports-[anchor-name:--a]:[justify-self:anchor-center] supports-[anchor-name:--a]:[position-area:block-end_span-all] supports-[anchor-name:--a]:[position-try-fallbacks:flip-block]";

const CALENDAR_LINK =
  "flex min-h-11 items-center text-[1rem] leading-[1.3] font-medium underline decoration-blush-deep underline-offset-[5px] hover:decoration-current";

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
 * positioning), so the popover hangs under it: centred on it but kept
 * inside the screen, and above it when there is no room below (Chrome and
 * Edge 125+, Safari 26+, Firefox 147+). Elsewhere it sits at the bottom of
 * the screen, centred, like a small sheet.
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
        className={cn(QUIET_LINK, "cursor-pointer")}
        popoverTarget={popoverId}
        style={{ anchorName: anchor }}
        type="button"
      >
        {m.calendar_add()}
      </button>
      <div className={POPOVER} id={popoverId} popover="auto" style={{ positionAnchor: anchor }}>
        <ul className="grid [&>li+li]:border-t [&>li+li]:border-ink/12">
          <li>
            <a className={CALENDAR_LINK} href={icsPath}>
              {m.calendar_ics()}
            </a>
          </li>
          {props.sessions.map((session) => (
            <li key={session.id}>
              <a
                className={CALENDAR_LINK}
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
