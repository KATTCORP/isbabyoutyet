// @vitest-environment jsdom
import type { ComponentProps } from "react";
import { fireEvent } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { BookingCalendarLink, SessionCalendarButton } from "@/components/add-to-calendar";
import { m } from "@/paraglide/messages";
import { calendarPopovers } from "@/test/calendarPopover";
import { renderWithRouter } from "@/test/renderWithRouter";

type ButtonProps = ComponentProps<typeof SessionCalendarButton>;

const TUESDAY = {
  endTime: "11:00",
  id: "tue",
  startTime: "10:00",
  weekday: 2,
} as const satisfies ButtonProps["session"];
const THURSDAY = {
  endTime: "11:00",
  id: "thu",
  startTime: "10:00",
  weekday: 4,
} as const satisfies ButtonProps["session"];

/** Six weeks from Tuesday 19 January 2027. */
const COURSE = {
  slug: "mamma-2027",
  startDate: "2027-01-19",
  weeks: 6,
} as const satisfies ButtonProps["course"];

test("a day's icon opens a native popover with Google Kalender and the .ics for that day only", async () => {
  using view = await renderWithRouter(
    <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />,
  );

  const [calendar, ...others] = calendarPopovers(view.container);
  expect(others).toEqual([]);
  expect(calendar?.button.getAttribute("type")).toBe("button");
  // An icon: what it does is in its accessible name and tooltip, naming the day.
  expect(calendar?.button.textContent).toBe("");
  expect(calendar?.button.querySelector("svg")).not.toBeNull();
  expect(calendar?.button.getAttribute("aria-label")).toBe(
    m.calendar_add_day({ day: "torsdagar" }),
  );
  expect(calendar?.button.getAttribute("title")).toBe(m.calendar_add_day({ day: "torsdagar" }));
  expect(calendar?.labels).toEqual([m.calendar_google(), m.calendar_other()]);
  expect(calendar?.hrefs).toEqual([
    "/calendar/mamma-2027/google/thu",
    "/calendar/mamma-2027.ics?sessions=thu",
  ]);
  // Google opens in a new tab; the .ics file opens where it is.
  expect(calendar?.popover.querySelectorAll('a[target="_blank"][rel="noopener"]')).toHaveLength(1);
});

test("a single class's icon names its date, not a weekday", async () => {
  using view = await renderWithRouter(
    <SessionCalendarButton
      course={{ slug: "jul", startDate: "2026-12-29", weeks: 1 }}
      locale="sv"
      session={TUESDAY}
    />,
  );

  expect(calendarPopovers(view.container)[0]?.button.getAttribute("aria-label")).toBe(
    m.calendar_add_day({ day: "tisdag 29 december" }),
  );
});

test("two on one page open their own popovers, each anchored to its own button", async () => {
  using view = await renderWithRouter(
    <>
      <SessionCalendarButton course={COURSE} locale="sv" session={TUESDAY} />
      <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />
    </>,
  );

  const [first, second] = calendarPopovers(view.container);
  expect(first?.popover.id).not.toBe(second?.popover.id);
  expect(first?.popover.id).toMatch(/^calendar-[\w-]+$/);
  for (const calendar of [first, second]) {
    expect(calendar?.button.style.getPropertyValue("anchor-name")).toBe(
      `--${calendar?.popover.id}`,
    );
    expect(calendar?.popover.style.getPropertyValue("position-anchor")).toBe(
      `--${calendar?.popover.id}`,
    );
  }
});

test("a booking's one link puts every booked day in the calendar at once, in the order chosen", async () => {
  using view = await renderWithRouter(
    <BookingCalendarLink className={undefined} sessionIds={["thu", "tue"]} slug="mamma-2027" />,
  );

  const links = view.container.querySelectorAll("a");
  expect(links).toHaveLength(1);
  expect(links[0]?.textContent).toBe(m.calendar_booking());
  expect(links[0]?.getAttribute("href")).toBe("/calendar/mamma-2027.ics?sessions=thu,tue");
});

/** The user agents the taps below come from. */
const USER_AGENTS = {
  androidFacebook:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.27.68;]",
  androidInstagram:
    "Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 Instagram 358.0.0.51.97 Android (34/14; 480dpi; 1080x2340; samsung; SM-S911B; dm1q; qcom; sv_SE; 668297227)",
  iosInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 358.0.0.27.92 (iPhone15,2; iOS 18_1; sv_SE; sv; scale=3.00; 1179x2556; 668297227)",
  iosSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
} as const satisfies Record<string, string>;

/** Stubs the user agent and `location.assign`, restored on dispose. */
function stubBrowser(userAgent: string) {
  const assign = vi.fn<(url: string) => void>();
  vi.stubGlobal("navigator", { userAgent });
  vi.stubGlobal("location", { ...window.location, assign });
  return Object.assign(assign, { [Symbol.dispose]: () => vi.unstubAllGlobals() });
}

test("a tap on the booking's link in Instagram opens the .ics in Safari; the href stays the plain path", async () => {
  using assign = stubBrowser(USER_AGENTS.iosInstagram);
  using view = await renderWithRouter(
    <BookingCalendarLink className={undefined} sessionIds={["thu", "tue"]} slug="mamma-2027" />,
  );

  const link = view.container.querySelector("a");
  expect(link?.getAttribute("href")).toBe("/calendar/mamma-2027.ics?sessions=thu,tue");
  const followed = link !== null && fireEvent.click(link);

  expect(followed).toBe(false);
  expect(assign).toHaveBeenCalledWith(
    `x-safari-${new URL("/calendar/mamma-2027.ics?sessions=thu,tue", document.baseURI).href}`,
  );
});

test("a tap on a day's .ics link in Safari is followed as it is", async () => {
  using assign = stubBrowser(USER_AGENTS.iosSafari);
  using view = await renderWithRouter(
    <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />,
  );

  // Notes whether the page let the tap through, then stops jsdom, which can't navigate.
  const taps: Array<boolean> = [];
  const noteTap = (event: Event) => {
    taps.push(!event.defaultPrevented);
    event.preventDefault();
  };
  document.addEventListener("click", noteTap);
  const removeListener: Disposable = {
    [Symbol.dispose]: () => document.removeEventListener("click", noteTap),
  };
  using _listener = removeListener;
  const link = view.container.querySelector('a[href$=".ics?sessions=thu"]');
  if (link !== null) {
    fireEvent.click(link);
  }

  expect(taps).toEqual([true]);
  expect(assign).not.toHaveBeenCalled();
});

test("a tap on a day's .ics link in Facebook on Android opens it in the default browser", async () => {
  using assign = stubBrowser(USER_AGENTS.androidFacebook);
  using view = await renderWithRouter(
    <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />,
  );

  const link = view.container.querySelector('a[href$=".ics?sessions=thu"]');
  const followed = link !== null && fireEvent.click(link);

  expect(followed).toBe(false);
  expect(assign.mock.calls[0]?.[0]).toMatch(
    /^intent:\/\/[^/]+\/calendar\/mamma-2027\.ics\?sessions=thu#Intent;scheme=https?;S\.browser_fallback_url=https?%3A%2F%2F.+;end$/,
  );
});

test("a tap on a day's Google Kalender link in Instagram on Android opens it in the default browser", async () => {
  using assign = stubBrowser(USER_AGENTS.androidInstagram);
  using view = await renderWithRouter(
    <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />,
  );

  const link = view.container.querySelector('a[href$="/google/thu"]');
  expect(link?.getAttribute("target")).toBe("_blank");
  const followed = link !== null && fireEvent.click(link);

  expect(followed).toBe(false);
  expect(assign.mock.calls[0]?.[0]).toMatch(
    /^intent:\/\/[^/]+\/calendar\/mamma-2027\/google\/thu#Intent;scheme=https?;S\.browser_fallback_url=https?%3A%2F%2F[^;]+%2Fcalendar%2Fmamma-2027%2Fgoogle%2Fthu;end$/,
  );
});
