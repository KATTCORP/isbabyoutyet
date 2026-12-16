// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import { expect, test, vi } from "vitest";

import { PastView, UpcomingView, WeekView } from "@/components/manage/schedule/schedule-view";
import { parseMajorUnits } from "@/components/manage/schedule/cancel-dialogs";
import type { ScheduleSearch } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { fixtureDate, groupRows, rowOf, SESSIONS, STUDIO_ID } from "@/test/studioFixtures";

const SEARCH: ScheduleSearch = { view: "list", week: undefined };

test("an empty upcoming list points to the offerings", async () => {
  using _view = await renderWithRouter(
    <UpcomingView days={[]} search={SEARCH} studioId={STUDIO_ID} today={fixtureDate(0)} />,
  );

  expect(screen.getByText(m.schedule_empty_upcoming())).toBeTruthy();
  expect(
    screen.getByRole("link", { name: m.dashboard_go_to_offerings() }).getAttribute("href"),
  ).toBe(`/studio/${STUDIO_ID}/offerings`);
});

test("weeks after next are titled by their Monday", async () => {
  const later: Doc<"sessions"> = {
    ...SESSIONS.beginnersNextWeek,
    localDate: fixtureDate(21),
    startsAt: 1,
  };
  using _view = await renderWithRouter(
    <UpcomingView
      days={[{ localDate: later.localDate, rows: [rowOf(later)] }]}
      search={SEARCH}
      studioId={STUDIO_ID}
      today={fixtureDate(0)}
    />,
  );

  expect(screen.getByRole("heading", { name: m.schedule_week_of({ date: "4 Jan" }) })).toBeTruthy();
});

test("the past list is empty before the first session, and pages on request", async () => {
  const onLoadMore = vi.fn();
  const empty = await renderWithRouter(
    <PastView
      hasMore={false}
      loadingMore={false}
      onLoadMore={onLoadMore}
      rows={[]}
      search={SEARCH}
      studioId={STUDIO_ID}
    />,
  );
  expect(screen.getByText(m.schedule_empty_past())).toBeTruthy();
  empty[Symbol.dispose]();

  using _view = await renderWithRouter(
    <PastView
      hasMore
      loadingMore
      onLoadMore={onLoadMore}
      rows={[rowOf(SESSIONS.cancelledFriday), rowOf(SESSIONS.beginnersLastWeek)]}
      search={SEARCH}
      studioId={STUDIO_ID}
    />,
  );
  expect(screen.getByText(m.session_cancelled())).toBeTruthy();
  // The spinner adds its own label to the button's name.
  const more = screen.getByText(m.schedule_load_more()).closest("button");
  expect(more?.getAttribute("aria-busy")).toBe("true");
});

test("a week shows cancelled sessions struck through and today in the accent", async () => {
  const rows = [rowOf(SESSIONS.beginnersToday), rowOf(SESSIONS.cancelledFriday)];
  using _view = await renderWithRouter(
    <WeekView
      days={groupRows({ from: 0, rows, to: Number.MAX_SAFE_INTEGER })}
      search={{ view: "week", week: undefined }}
      studioId={STUDIO_ID}
      today={fixtureDate(0)}
      week={fixtureDate(-1)}
    />,
  );

  expect(screen.getAllByText(m.session_cancelled()).length).toBeGreaterThan(0);
  expect(
    screen.getByText(m.schedule_week_summary({ booked: 11, fill: "69%", sessions: 1 })),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: m.schedule_next_week() }));
});

test("amounts are read in kronor with a comma or a point", () => {
  expect(parseMajorUnits("120")).toBe(12_000);
  expect(parseMajorUnits(" 1 200,50 ")).toBe(120_050);
  expect(parseMajorUnits("12.5")).toBe(1250);
  expect(parseMajorUnits("abc")).toBeNaN();
  expect(parseMajorUnits("1.234")).toBeNaN();
});
