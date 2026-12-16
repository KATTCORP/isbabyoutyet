// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { DAY_MS, startOfLocalDay } from "@marvetta/backend/src/zonedTime";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  OTHER_STUDIO_ID,
  answerStudio,
  fixedClockResource,
  groupRows,
  STOCKHOLM,
  STUDIO_ID,
  studioWorld,
} from "@/test/studioFixtures";
import type { ScheduleRow } from "@/test/studioFixtures";

const SCHEDULE = `/studio/${STUDIO_ID}/schedule`;

type RangeAnswer = (
  args: FunctionArgs<typeof api.schedule.range>,
) => FunctionReturnType<typeof api.schedule.range>;
type PastAnswer = (
  args: FunctionArgs<typeof api.schedule.past>,
) => FunctionReturnType<typeof api.schedule.past>;

/** A studio session whose `schedule.range` / `schedule.past` calls are recorded. */
function scheduleSession(rows: Array<ScheduleRow> | null = null) {
  const world = studioWorld(rows ? { rows } : {});
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, world);
  const range = vi.fn<RangeAnswer>((args) =>
    groupRows({ from: args.from, rows: world.rows, to: args.to }),
  );
  session.answer(api.schedule.range, range);
  return Object.assign(session, { range, world });
}

const at = (date: string) => startOfLocalDay({ date, timeZone: STOCKHOLM });

test("the week view loads this week on the studio's clock and lays out its days", async () => {
  using _clock = fixedClockResource();
  await using session = scheduleSession();
  await using _app = await renderApp({ initialEntry: SCHEDULE, session });

  expect(screen.getByRole("heading", { level: 1, name: m.schedule_title() })).toBeTruthy();
  expect(session.range).toHaveBeenCalledWith({
    from: at("2026-12-14"),
    studioId: STUDIO_ID,
    to: at("2026-12-21"),
  });
  const thursday = screen.getAllByRole("region", { name: /Thursday 17 December/ })[0]!;
  expect(within(thursday).getByText("Women's training")).toBeTruthy();
  expect(within(thursday).getByText(m.session_full())).toBeTruthy();
  // Last week's session is outside the range.
  expect(screen.queryByText("14 Dec – 20 Dec")).toBeTruthy();
  await vi.waitFor(() => {
    expect(document.title).toBe(m.schedule_meta_title());
  });
});

test("a week in the URL is read as its Monday, and the arrows move a week", async () => {
  using _clock = fixedClockResource();
  await using session = scheduleSession();
  await using app = await renderApp({ initialEntry: `${SCHEDULE}?week=2026-12-23`, session });

  expect(session.range).toHaveBeenLastCalledWith({
    from: at("2026-12-21"),
    studioId: STUDIO_ID,
    to: at("2026-12-28"),
  });
  fireEvent.click(screen.getByRole("link", { name: m.schedule_prev_week() }));
  await vi.waitFor(() => {
    expect(session.range).toHaveBeenCalledWith({
      from: at("2026-12-14"),
      studioId: STUDIO_ID,
      to: at("2026-12-21"),
    });
  });
  expect(app.router.state.location.search).toEqual({ view: "week", week: "2026-12-14" });
  expect(await screen.findByText("14 Dec – 20 Dec")).toBeTruthy();
});

test("the upcoming list reads five weeks from the start of today, a panel per week", async () => {
  using _clock = fixedClockResource();
  await using session = scheduleSession();
  await using _app = await renderApp({ initialEntry: `${SCHEDULE}?view=list`, session });

  expect(session.range).toHaveBeenCalledWith({
    from: at("2026-12-15"),
    studioId: STUDIO_ID,
    to: at("2026-12-15") + 35 * DAY_MS,
  });
  expect(screen.getByRole("heading", { name: m.schedule_this_week() })).toBeTruthy();
  expect(screen.getByRole("heading", { name: m.schedule_next_week() })).toBeTruthy();
  expect(screen.getByText(m.schedule_today())).toBeTruthy();
  expect(screen.getByText(m.schedule_tomorrow())).toBeTruthy();
  expect(screen.getByRole("link", { current: "page", name: m.schedule_tab_list() })).toBeTruthy();
});

test("past sessions load a page at a time, newest first", async () => {
  using _clock = fixedClockResource();
  await using session = scheduleSession();
  const past = vi.fn<PastAnswer>((args) => ({
    continueCursor: args.paginationOpts.cursor === null ? "1" : "2",
    isDone: args.paginationOpts.cursor !== null,
    page: session.world.rows
      .filter((row) => row.session.startsAt < at("2026-12-15"))
      .slice(
        args.paginationOpts.cursor === null ? 0 : 1,
        args.paginationOpts.cursor === null ? 1 : 2,
      ),
  }));
  session.answer(api.schedule.past, past);
  await using _app = await renderApp({ initialEntry: `${SCHEDULE}?view=past`, session });

  expect(past).toHaveBeenCalledWith({
    now: at("2026-12-15"),
    paginationOpts: { cursor: null, numItems: 20 },
    studioId: STUDIO_ID,
  });
  expect(screen.getByText("Muay Thai for beginners")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.schedule_load_more() }));
  await vi.waitFor(() => {
    expect(past).toHaveBeenCalledTimes(2);
  });
});

test("a week with nothing on says so", async () => {
  using _clock = fixedClockResource();
  await using session = scheduleSession([]);
  await using _app = await renderApp({ initialEntry: SCHEDULE, session });

  expect(screen.getAllByText(m.schedule_empty_week_description()).length).toBeGreaterThan(0);
});

test("another studio's schedule is a 404", async () => {
  await using session = scheduleSession();
  await using _app = await renderApp({
    initialEntry: `/studio/${OTHER_STUDIO_ID}/schedule`,
    session,
  });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
});
