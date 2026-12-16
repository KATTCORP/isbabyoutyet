// @vitest-environment jsdom
import { expect, test } from "vitest";

import { AddToCalendar } from "@/components/add-to-calendar";
import { m } from "@/paraglide/messages";
import { calendarPopovers } from "@/test/calendarPopover";
import { renderWithRouter } from "@/test/renderWithRouter";

const SESSIONS = [
  { id: "tue", weekday: 2 },
  { id: "thu", weekday: 4 },
] as const;

test("a button opens a native popover with the course's .ics file and a Google link per day", async () => {
  using view = await renderWithRouter(
    <AddToCalendar booked={false} className="cal" sessions={SESSIONS} slug="mamma-2027" />,
  );

  const [calendar, ...others] = calendarPopovers(view.container);
  expect(others).toEqual([]);
  expect(calendar?.button.textContent).toBe(m.calendar_add());
  expect(calendar?.button.getAttribute("type")).toBe("button");
  expect(calendar?.hrefs).toEqual([
    "/calendar/mamma-2027.ics",
    "/calendar/mamma-2027/google/tue",
    "/calendar/mamma-2027/google/thu",
  ]);
  expect(calendar?.labels).toEqual([
    m.calendar_ics(),
    m.calendar_google_session({ weekday: "tisdagar" }),
    m.calendar_google_session({ weekday: "torsdagar" }),
  ]);
  // Google opens in a new tab; the .ics file downloads where it is.
  const google = calendar?.popover.querySelectorAll('a[target="_blank"][rel="noopener"]');
  expect(google?.length).toBe(2);
});

test("a booking's days: the .ics file has only those, and one day is just 'Google Kalender'", async () => {
  using view = await renderWithRouter(
    <AddToCalendar booked className={undefined} sessions={[SESSIONS[1]]} slug="mamma-2027" />,
  );

  const [calendar] = calendarPopovers(view.container);
  expect(calendar?.hrefs).toEqual([
    "/calendar/mamma-2027.ics?sessions=thu",
    "/calendar/mamma-2027/google/thu",
  ]);
  expect(calendar?.labels[1]).toBe(m.calendar_google());
});

test("two on one page open their own popovers, each anchored to its own button", async () => {
  using view = await renderWithRouter(
    <>
      <AddToCalendar booked={false} className={undefined} sessions={SESSIONS} slug="a" />
      <AddToCalendar booked={false} className={undefined} sessions={SESSIONS} slug="b" />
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
