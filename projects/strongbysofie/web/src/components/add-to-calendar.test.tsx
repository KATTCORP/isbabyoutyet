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
    "/calendar/mamma-2027/google/thu?lang=sv",
    "/calendar/mamma-2027.ics?sessions=thu&lang=sv",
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
    <BookingCalendarLink
      className={undefined}
      locale="sv"
      sessionIds={["thu", "tue"]}
      slug="mamma-2027"
    />,
  );

  const links = view.container.querySelectorAll("a");
  expect(links).toHaveLength(1);
  expect(links[0]?.textContent).toBe(m.calendar_booking());
  expect(links[0]?.getAttribute("href")).toBe("/calendar/mamma-2027.ics?sessions=thu,tue&lang=sv");
});

const IOS_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 358.0.0.27.92 (iPhone15,2; iOS 18_1; sv_SE; sv; scale=3.00; 1179x2556; 668297227)";
const IOS_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

type Tapped = Disposable & {
  /** The addresses `location.assign` was sent to. */
  readonly assigned: ReadonlyArray<string>;
  /** Whether the browser was let to follow the link. */
  readonly followed: boolean;
};

/**
 * Taps the link matching `selector` in `container` under `userAgent`; the
 * page's own handler decides, then jsdom (which can't navigate) is stopped.
 */
function tap(input: { container: HTMLElement; selector: string; userAgent: string }): Tapped {
  const assign = vi.fn<(url: string) => void>();
  vi.stubGlobal("navigator", { userAgent: input.userAgent });
  vi.stubGlobal("location", { ...window.location, assign });
  let followed = false;
  const noteTap = (event: Event) => {
    followed = !event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener("click", noteTap);
  const link = input.container.querySelector(input.selector);
  if (link !== null) {
    fireEvent.click(link);
  }
  document.removeEventListener("click", noteTap);
  return {
    assigned: assign.mock.calls.map(([url]) => url),
    followed,
    [Symbol.dispose]: () => vi.unstubAllGlobals(),
  };
}

test("in an in-app browser, every calendar link goes to the system browser instead", async () => {
  using view = await renderWithRouter(
    <>
      <BookingCalendarLink
        className={undefined}
        locale="sv"
        sessionIds={["thu", "tue"]}
        slug="mamma-2027"
      />
      <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />
    </>,
  );

  for (const selector of [
    "[data-booking-calendar]",
    'a[href$="/google/thu?lang=sv"]',
    'a[href$=".ics?sessions=thu&lang=sv"]',
  ]) {
    using tapped = tap({ container: view.container, selector, userAgent: IOS_INSTAGRAM });
    expect(tapped.followed).toBe(false);
    expect(tapped.assigned).toHaveLength(1);
  }
});

test("in Safari, the calendar links are followed as they are", async () => {
  using view = await renderWithRouter(
    <SessionCalendarButton course={COURSE} locale="sv" session={THURSDAY} />,
  );

  using tapped = tap({
    container: view.container,
    selector: 'a[href$=".ics?sessions=thu&lang=sv"]',
    userAgent: IOS_SAFARI,
  });
  expect(tapped.followed).toBe(true);
  expect(tapped.assigned).toEqual([]);
});
