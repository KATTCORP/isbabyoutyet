import { calendarFilePath, googleCalendarPath } from "@strongbysofie/backend/src/calendarLinks";
import type { CourseSession } from "@strongbysofie/backend/src/courses";
import { cn } from "@workspace/ui/lib/utils";
import { CalendarPlusIcon } from "lucide-react";
import { useId } from "react";
import type { MouseEvent } from "react";

import { LINE_BUTTON } from "@/components/site-ui";
import { sessionDayName } from "@/lib/course-format";
import type { CourseSchedule } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The links on paper with an ink edge and a hard shadow, floating over the page in the top layer. */
const POPOVER =
  "inset-x-0 top-auto bottom-3 m-0 mx-auto w-max max-w-[min(22rem,calc(100vw-1.5rem))] border-2 border-ink bg-paper px-4 py-1 text-ink shadow-[0.3125rem_0.3125rem_0_var(--color-ink)] supports-[anchor-name:--a]:inset-auto supports-[anchor-name:--a]:mx-3 supports-[anchor-name:--a]:my-1.5 supports-[anchor-name:--a]:[justify-self:anchor-center] supports-[anchor-name:--a]:[position-area:block-end_span-all] supports-[anchor-name:--a]:[position-try-fallbacks:flip-block]";

const CALENDAR_LINK =
  "flex min-h-11 items-center text-[1rem] leading-[1.3] font-medium underline decoration-blush-deep underline-offset-[5px] hover:decoration-current";

/** A small square around the icon, still a full 44px to tap: it sits in a line of text. */
const ICON_BUTTON =
  "-my-2.5 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-muted focus-visible:outline-2 focus-visible:outline-ink";

/**
 * The in-app browsers of Instagram, Facebook and Messenger (`FBAN`, `FBAV`,
 * `FB_IAB`), TikTok (`musical_ly`, `BytedanceWebview`, `TikTok`), LinkedIn
 * and Snapchat, by the tokens their apps add to the user agent.
 */
const IN_APP_BROWSER =
  /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|LinkedInApp|Snapchat/;

/**
 * Where to send a calendar link (`url`, absolute) instead when the page runs
 * in an app's in-app browser (`userAgent`), or `null` to follow it as is.
 * In-app browsers don't hand an `.ics` file to the phone's calendar the way
 * Safari and Chrome do (the tap does nothing), and they aren't signed in to
 * Google, so Google Kalender's "add event" page bounces to its marketing
 * page. So the link goes to the system browser: on iOS by
 * `x-safari-https://…` (iOS 17+ opens Safari), on Android by an `intent://`
 * with no package (the default browser, or an app that takes the address,
 * such as Google Kalender), falling back to the same address. In-app
 * browsers pass both schemes on to the OS.
 *
 * @internal Exported for tests.
 */
export function systemBrowserUrl(input: { readonly url: URL; readonly userAgent: string }) {
  if (!IN_APP_BROWSER.test(input.userAgent)) {
    return null;
  }
  if (/iPhone|iPad|iPod/.test(input.userAgent)) {
    return `x-safari-${input.url.href}`;
  }
  if (/Android/.test(input.userAgent)) {
    const scheme = input.url.protocol.slice(0, -1);
    return `intent://${input.url.host}${input.url.pathname}${input.url.search}#Intent;scheme=${scheme};S.browser_fallback_url=${encodeURIComponent(input.url.href)};end`;
  }
  return null;
}

/**
 * A calendar link's `onClick`: in an in-app browser, opens the link in the
 * system browser (`systemBrowserUrl`). It reads the user agent on the
 * click, not on the server, so the CDN-cached HTML and its hydration are
 * the same for everyone: the site's own path.
 */
function openInSystemBrowser(event: MouseEvent<HTMLAnchorElement>) {
  const escape = systemBrowserUrl({
    url: new URL(event.currentTarget.href),
    userAgent: navigator.userAgent,
  });
  if (escape === null) {
    return;
  }
  event.preventDefault();
  window.location.assign(escape);
}

/** `useId()` (`«r1»`, `_r_1_`) as something both an id and a CSS dashed ident accept. */
function plainId(id: string) {
  return id.replaceAll(/[^\w-]/g, "");
}

type SessionCalendarButtonProps = {
  /** The course as its pages show it: its slug for the links, its schedule to name the day. */
  readonly course: CourseSchedule & { readonly slug: string };
  readonly locale: Locale;
  readonly session: Pick<CourseSession, "endTime" | "id" | "startTime" | "weekday">;
};

/**
 * A calendar icon beside one session day's line ("Tisdagar 18:00"): it
 * opens a native popover (the `popover` attribute, opened by
 * `popovertarget`) to put that day in a calendar, Google Kalender (its
 * "add event" page, repeating weekly for the whole course) or the `.ics`
 * file with only that day (`?sessions=`) for Apple, Outlook and the rest.
 * The browser opens and closes it (outside click, Escape) with no state of
 * ours, and draws it in the top layer, so it covers the page instead of
 * pushing it down and no `overflow` clips it. Each button is its own
 * popover's anchor (CSS anchor positioning), so the popover hangs under
 * it: centred on it but kept inside the screen, and above it when there is
 * no room below (Chrome and Edge 125+, Safari 26+, Firefox 147+). Elsewhere
 * it sits at the bottom of the screen, centred, like a small sheet.
 *
 * Both links go through the site's own routes
 * (`backend/src/calendarLinks.ts`), so a calendar gets the course as it is
 * now, in the visitor's language. In an app's in-app browser (Instagram,
 * Facebook, TikTok, …), both open in the system browser instead
 * (`systemBrowserUrl`): there a tap on the `.ics` link does nothing, and
 * Google Kalender, not signed in, shows its marketing page.
 */
export function SessionCalendarButton(props: SessionCalendarButtonProps) {
  const popoverId = `calendar-${plainId(useId())}`;
  // CSS anchor positioning: the popover is placed by the button that opens it.
  const anchor = `--${popoverId}`;
  const label = m.calendar_add_day({
    day: sessionDayName(props.course, { locale: props.locale, session: props.session }),
  });
  return (
    <span className="inline-flex" data-add-to-calendar="">
      <button
        aria-controls={popoverId}
        aria-label={label}
        className={ICON_BUTTON}
        popoverTarget={popoverId}
        style={{ anchorName: anchor }}
        title={label}
        type="button"
      >
        <CalendarPlusIcon aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      <span
        aria-label={label}
        className={POPOVER}
        id={popoverId}
        popover="auto"
        role="dialog"
        style={{ positionAnchor: anchor }}
      >
        <span className="grid font-normal [&>a+a]:border-t [&>a+a]:border-ink/12">
          <a
            className={CALENDAR_LINK}
            href={googleCalendarPath({
              courseRef: props.course.slug,
              locale: null,
              sessionId: props.session.id,
            })}
            onClick={openInSystemBrowser}
            rel="noopener"
            target="_blank"
          >
            {m.calendar_google()}
          </a>
          <a
            className={CALENDAR_LINK}
            href={calendarFilePath({
              courseRef: props.course.slug,
              locale: null,
              sessionIds: [props.session.id],
            })}
            onClick={openInSystemBrowser}
          >
            {m.calendar_other()}
          </a>
        </span>
      </span>
    </span>
  );
}

type BookingCalendarLinkProps = {
  /** Places the link (its margin). */
  readonly className: string | undefined;
  /** The days booked, in the order chosen. */
  readonly sessionIds: ReadonlyArray<string>;
  readonly slug: string;
};

/**
 * "Lägg in dina pass i kalendern 📅" on a booking's page: one link to the
 * course's `.ics` file with every day booked (`?sessions=`), so two days
 * go in at once. The same on every device: Google Kalender's one "add
 * event" page can't hold two weekly events, and Android's Google Kalender
 * opens the file too. In an app's in-app browser (a booking's link opened
 * from Instagram, say), where a tap on an `.ics` link does nothing, it
 * opens in the system browser instead (`systemBrowserUrl`).
 */
export function BookingCalendarLink(props: BookingCalendarLinkProps) {
  return (
    <a
      className={cn(LINE_BUTTON, props.className)}
      data-booking-calendar=""
      href={calendarFilePath({ courseRef: props.slug, locale: null, sessionIds: props.sessionIds })}
      onClick={openInSystemBrowser}
    >
      {m.calendar_booking()}
    </a>
  );
}
