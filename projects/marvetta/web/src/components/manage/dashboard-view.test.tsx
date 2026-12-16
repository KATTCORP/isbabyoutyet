// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import { expect, test, vi } from "vitest";

import { DashboardView } from "@/components/manage/dashboard-view";
import { formatMoney } from "@/lib/format";
import type { DashboardViewProps } from "@/components/manage/dashboard-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import {
  allRows,
  CUSTOMERS,
  FIXTURE_NOW,
  fixtureAt,
  groupRows,
  rowOf,
  SESSIONS,
  STUDIO_ID,
  settingsFixture,
  statsFixture,
  studioDoc,
} from "@/test/studioFixtures";

function props(overrides: Partial<DashboardViewProps> = {}): DashboardViewProps {
  return {
    coachName: "Elin Andersson",
    newClients: [CUSTOMERS.johan, CUSTOMERS.sam],
    now: FIXTURE_NOW,
    onResumeBooking: vi.fn<() => void>(),
    resuming: false,
    settings: settingsFixture(),
    stats: statsFixture(),
    upcoming: groupRows({ from: FIXTURE_NOW, rows: allRows(), to: FIXTURE_NOW + 7 * 86_400_000 }),
    ...overrides,
  };
}

function section(name: string) {
  const heading = screen.getByRole("heading", { name });
  const found = heading.closest("section");
  if (!found) {
    throw new Error(`no section for ${name}`);
  }
  return within(found);
}

test("a busy day: greeting, summary, today's sessions, numbers and the week ahead", async () => {
  using _view = await renderWithRouter(<DashboardView {...props()} />);

  expect(
    screen.getByRole("heading", { level: 1, name: m.dashboard_greeting_morning({ name: "Elin" }) }),
  ).toBeTruthy();
  expect(screen.getByText("Tuesday 15 December")).toBeTruthy();
  expect(screen.getByText(m.dashboard_today_many({ booked: 12, count: 2 }))).toBeTruthy();
  expect(section(m.dashboard_today()).getByText("Muay Thai for beginners")).toBeTruthy();
  expect(section(m.dashboard_today()).getByText("Personal training with Elin")).toBeTruthy();

  // Revenue is down 16 % on last month.
  expect(screen.getByText("SEK 34,800")).toBeTruthy();
  expect(screen.getByText("16%")).toBeTruthy();
  expect(screen.getByText(m.dashboard_vs_last_month({ amount: "SEK 41,200" }))).toBeTruthy();
  expect(screen.getByText("58")).toBeTruthy();
  expect(screen.getByText("92%")).toBeTruthy();
  expect(screen.getByText("81%")).toBeTruthy();

  const comingUp = section(m.dashboard_coming_up());
  expect(comingUp.getByText("Women's training")).toBeTruthy();
  expect(comingUp.getByText(m.session_waiting({ count: 3 }))).toBeTruthy();
  // Cancelled sessions stay out of what's coming up.
  expect(comingUp.queryByText(m.session_cancelled())).toBeNull();

  const queues = section(m.dashboard_queues());
  expect(queues.getByText("Women's training")).toBeTruthy();
  expect(queues.getByText(m.session_full())).toBeTruthy();
  expect(queues.getByRole("link").getAttribute("href")).toBe(
    `/studio/${STUDIO_ID}/schedule/${SESSIONS.womenThursday._id}?view=week&week=2026-12-14`,
  );

  const clients = section(m.dashboard_new_clients());
  expect(clients.getByText(m.dashboard_new_this_month({ count: 4 }))).toBeTruthy();
  expect(clients.getByText("Johan Berg")).toBeTruthy();
  expect(clients.getByText("3 days ago")).toBeTruthy();

  const page = section(m.shell_public_page());
  expect(page.getByText("marvetta.com/kraftmuaythai")).toBeTruthy();
  expect(page.getByRole("link", { name: m.dashboard_open_page() }).getAttribute("href")).toBe(
    "/kraftmuaythai",
  );
  // A studio with a handle isn't nudged to claim one.
  expect(screen.queryByText(m.dashboard_claim_title())).toBeNull();
  expect(screen.queryByText(m.dashboard_paused_title())).toBeNull();
});

test("a paused studio offers to open booking again", async () => {
  const view = props({
    settings: settingsFixture({ studio: studioDoc({ bookingState: "paused" }) }),
  });
  using _view = await renderWithRouter(<DashboardView {...view} />);

  expect(screen.getByText(m.dashboard_paused_title())).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.dashboard_resume_booking() }));
  expect(view.onResumeBooking).toHaveBeenCalledOnce();
});

test("opening booking shows it is busy", async () => {
  const settings = settingsFixture({ studio: studioDoc({ bookingState: "paused" }) });
  using _view = await renderWithRouter(<DashboardView {...props({ resuming: true, settings })} />);

  const button = screen.getByRole("button", { name: new RegExp(m.dashboard_resume_booking()) });
  expect(button.getAttribute("aria-busy")).toBe("true");
});

test("a young studio: no handle yet, nothing today, first month and no history", async () => {
  const studio = studioDoc({ currency: "GBP", handle: null, name: "Hannah Price Pilates" });
  const view = props({
    coachName: "Hannah Price",
    newClients: [],
    now: fixtureAt({ days: 0, time: "20:00" }),
    settings: settingsFixture({ studio }),
    stats: statsFixture({
      attendanceRate: null,
      currency: "GBP",
      fillRate: null,
      newClientsThisMonth: 0,
      revenue: { lastMonthOre: 0, otherCurrencies: [], thisMonthOre: 1800 },
      today: [],
    }),
    upcoming: [],
  });
  using _view = await renderWithRouter(<DashboardView {...view} />);

  expect(
    screen.getByRole("heading", {
      level: 1,
      name: m.dashboard_greeting_evening({ name: "Hannah" }),
    }),
  ).toBeTruthy();
  expect(screen.getByText(m.dashboard_today_none())).toBeTruthy();
  expect(screen.getByText(m.dashboard_empty_schedule())).toBeTruthy();
  expect(screen.getByText(m.dashboard_nothing_coming())).toBeTruthy();
  expect(screen.getByText(m.dashboard_first_month())).toBeTruthy();
  expect(screen.getAllByText(m.dashboard_after_first())).toHaveLength(2);
  expect(screen.getByText(m.dashboard_no_queues())).toBeTruthy();
  expect(screen.getByText(m.dashboard_no_clients())).toBeTruthy();

  const claim = screen.getByRole("link", {
    name: m.dashboard_claim_cta({ handle: "kraft-muay-thai" }),
  });
  expect(claim.getAttribute("href")).toBe(
    `/studio/${STUDIO_ID}/settings/address?handle=kraft-muay-thai`,
  );
  expect(screen.getByText("marvetta.com/c-k7m2qp")).toBeTruthy();
});

test("a free day points at the days ahead, and a queue with room asks for a promotion", async () => {
  const freed: Doc<"sessions"> = { ...SESSIONS.womenThursday, bookedCount: 13 };
  const view = props({
    now: fixtureAt({ days: 0, time: "13:00" }),
    settings: settingsFixture({ studio: studioDoc({ handle: null }), suggestedHandle: null }),
    stats: statsFixture({
      revenue: { lastMonthOre: 100_000, otherCurrencies: [], thisMonthOre: 150_000 },
      today: [],
    }),
    upcoming: groupRows({ from: 0, rows: [rowOf(freed)], to: Number.MAX_SAFE_INTEGER }),
  });
  using _view = await renderWithRouter(<DashboardView {...view} />);

  expect(
    screen.getByRole("heading", {
      level: 1,
      name: m.dashboard_greeting_afternoon({ name: "Elin" }),
    }),
  ).toBeTruthy();
  expect(screen.getByText(m.dashboard_free_day())).toBeTruthy();
  expect(screen.getByText("50%")).toBeTruthy();
  expect(section(m.dashboard_queues()).getByText(m.dashboard_spot_free({ count: 1 }))).toBeTruthy();
  expect(screen.getByRole("link", { name: m.dashboard_claim_cta_plain() })).toBeTruthy();
});

test("growth from a tiny month shows last month's amount, not a silly percentage", async () => {
  const view = props({
    stats: statsFixture({
      revenue: { lastMonthOre: 1800, otherCurrencies: [], thisMonthOre: 16_800 },
    }),
  });
  using _view = await renderWithRouter(<DashboardView {...view} />);

  expect(screen.getByText(m.dashboard_vs_last_month({ amount: "SEK 18" }))).toBeTruthy();
  expect(screen.queryByText("833%")).toBeNull();
});

test("one session today reads in the singular", async () => {
  const view = props({ stats: statsFixture({ today: [rowOf(SESSIONS.beginnersToday)] }) });
  using _view = await renderWithRouter(<DashboardView {...view} />);

  expect(screen.getByText(m.dashboard_today_one({ booked: 11 }))).toBeTruthy();
});

test("revenue in a previous currency is named apart, never added in", async () => {
  const view = props({
    stats: statsFixture({
      currency: "EUR",
      revenue: {
        lastMonthOre: 0,
        otherCurrencies: [{ currency: "SEK", lastMonthOre: 900_000, thisMonthOre: 120_000 }],
        thisMonthOre: 45_000,
      },
    }),
  });
  using _view = await renderWithRouter(<DashboardView {...view} />);

  expect(screen.getByText(formatMoney({ currency: "EUR", ore: 45_000 }))).toBeTruthy();
  expect(
    screen.getByText(
      m
        .dashboard_revenue_other({ amounts: formatMoney({ currency: "SEK", ore: 120_000 }) })
        .replaceAll(/\s/g, " "),
    ),
  ).toBeTruthy();
});
