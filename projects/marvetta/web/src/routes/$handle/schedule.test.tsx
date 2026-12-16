// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { makeResource } from "@marvetta/backend/convex/test.resource";
import type { LocalizedText } from "@marvetta/backend/convex/validators";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { answerPublicStudio, publicWorld } from "@/test/publicFixtures";
import type { PublicWorld } from "@/test/publicFixtures";
import { renderApp } from "@/test/renderApp";
import { fakeId, fixedClockResource, fixtureAt, OFFERINGS, SESSIONS } from "@/test/studioFixtures";

const sv = { locale: "sv" } as const satisfies { locale: Locale };

function visitorSession(world: PublicWorld = publicWorld()) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  answerPublicStudio(session, world);
  return session;
}

/** The visitor's browser reports `timeZone` until disposed. */
function viewerZoneResource(timeZone: string) {
  const options: Intl.ResolvedDateTimeFormatOptions = {
    ...new Intl.DateTimeFormat().resolvedOptions(),
    timeZone,
  };
  const spy = vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue(options);
  return makeResource({}, () => {
    spy.mockRestore();
  });
}

test("the schedule shows this week by day: spots, the queue, a course's dates, a cancellation", async () => {
  using _clock = fixedClockResource();
  using _zone = viewerZoneResource("Europe/Stockholm");
  await using session = visitorSession();
  await using app = await renderApp({ initialEntry: "/kraftmuaythai/schedule", session });

  expect(
    screen.getByRole("heading", { level: 1, name: m.site_schedule_title({}, sv) }),
  ).toBeTruthy();
  expect(screen.getByText(m.site_schedule_eyebrow({ number: 51 }, sv))).toBeTruthy();
  expect(screen.getByText(m.site_times_in({ city: "Stockholm" }, sv))).toBeTruthy();

  const today = screen.getByRole("region", { name: m.site_today({}, sv) });
  expect(within(today).getByText("18:30")).toBeTruthy();
  expect(within(today).getByText(m.site_spots_left({ count: 5 }, sv))).toBeTruthy();
  expect(within(today).getByRole("link", { name: m.site_book({}, sv) })).toBeTruthy();

  const tomorrow = screen.getByRole("region", { name: m.site_tomorrow({}, sv) });
  expect(
    within(tomorrow)
      .getByRole("link", { name: m.site_course_session({}, sv) })
      .getAttribute("href"),
  ).toBe(`/kraftmuaythai/${OFFERINGS.intro._id}`);

  const thursday = screen.getByRole("region", { name: "torsdag 17 december" });
  expect(within(thursday).getByText(m.site_full({}, sv))).toBeTruthy();
  expect(within(thursday).getByText(m.site_waitlist_count({ count: 3 }, sv))).toBeTruthy();
  expect(within(thursday).getByRole("link", { name: m.site_join_waitlist({}, sv) })).toBeTruthy();

  const friday = screen.getByRole("region", { name: "fredag 18 december" });
  expect(within(friday).getByText("Coach is ill")).toBeTruthy();
  expect(within(friday).getByText("17:00").className).toContain("line-through");
  expect(within(friday).queryByRole("link", { name: m.site_book({}, sv) })).toBeNull();
  // Same clock as the studio: no second time.
  expect(screen.queryByText(/hos dig/)).toBeNull();

  fireEvent.click(screen.getByRole("link", { name: m.site_schedule_next({}, sv) }));
  await vi.waitFor(() => {
    expect(app.router.state.location.search).toEqual({ week: 1 });
  });
  expect(await screen.findByText(m.site_schedule_next_week({}, sv))).toBeTruthy();
  expect(screen.getByRole("region", { name: "tisdag 22 december" })).toBeTruthy();
});

test("a visitor elsewhere sees their own time beside the studio's", async () => {
  using _clock = fixedClockResource();
  using _zone = viewerZoneResource("America/New_York");
  await using session = visitorSession();
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai/schedule", session });

  expect(screen.getAllByText(/18:30 Stockholm · 12:30 hos dig/).length).toBeGreaterThan(0);
});

test("a week out of reach shows the last week the schedule has", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using app = await renderApp({ initialEntry: "/kraftmuaythai/schedule?week=9", session });

  expect(app.router.state.location.search).toEqual({ week: 5 });
  expect(screen.getByText(m.site_schedule_empty({}, sv))).toBeTruthy();
  expect(screen.getByRole("link", { name: m.site_schedule_next({}, sv) })).toBeTruthy();
});

test("an offering's page: a course lists every date and queues as a whole", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using app = await renderApp({
    initialEntry: `/kraftmuaythai/${OFFERINGS.intro._id}`,
    session,
  });

  expect(screen.getByRole("heading", { level: 1, name: "Introkurs, 6 veckor" })).toBeTruthy();
  expect(screen.getByText(m.site_offering_course_dates({}, sv))).toBeTruthy();
  expect(screen.getByText(m.site_price_whole_course({}, sv))).toBeTruthy();
  expect(
    screen.getByText(m.site_offering_course_full({ studio: "Kraft Muay Thai" }, sv)),
  ).toBeTruthy();
  await vi.waitFor(() => {
    expect(document.title).toBe("Introkurs, 6 veckor · Kraft Muay Thai");
  });

  fireEvent.click(screen.getByRole("link", { name: m.site_join_waitlist({}, sv) }));
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/${OFFERINGS.intro._id}/book`);
  });
});

test("a class's page lists its next sessions to book; a draft is a 404 in the site", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using app = await renderApp({
    initialEntry: `/kraftmuaythai/${OFFERINGS.beginners._id}`,
    session,
  });

  expect(screen.getByText(m.site_offering_upcoming({}, sv))).toBeTruthy();
  expect(screen.getByText(m.site_weekly({ time: "18:30", weekday: "tisdag" }, sv))).toBeTruthy();
  expect(screen.getAllByRole("link", { name: m.site_book({}, sv) })).toHaveLength(2);

  await app.router.navigate({
    params: { handle: "kraftmuaythai", offeringId: OFFERINGS.draft._id },
    to: "/$handle/$offeringId",
  });
  expect(
    await screen.findByRole("heading", { name: m.site_offering_not_found_title({}, sv) }),
  ).toBeTruthy();
});

test("a course that has started is closed to new clients, its past dates marked", async () => {
  using _clock = fixedClockResource();
  const started = fixtureAt({ days: -1, time: "19:00" });
  const world = publicWorld({
    sessions: [
      ...Object.values(SESSIONS),
      {
        ...SESSIONS.introWednesday,
        _id: fakeId<"sessions">("session-intro-first"),
        endsAt: started + 90 * 60_000,
        localDate: "2026-12-14",
        startsAt: started,
      },
    ],
  });
  await using session = visitorSession(world);
  await using _app = await renderApp({
    initialEntry: `/kraftmuaythai/${OFFERINGS.intro._id}`,
    session,
  });

  expect(screen.getByText(m.site_offering_course_closed({}, sv))).toBeTruthy();
  expect(screen.getByText(m.site_started({}, sv))).toBeTruthy();
  expect(screen.queryByRole("link", { name: m.site_offering_book_course({}, sv) })).toBeNull();
});

test("PT with nothing open and nothing written yet still reads well", async () => {
  using _clock = fixedClockResource();
  const blank: LocalizedText = { en: "", sv: "" };
  const world = publicWorld({
    offerings: [{ ...OFFERINGS.pt, description: blank, summary: blank }],
    sessions: [],
  });
  await using session = visitorSession(world);
  await using _app = await renderApp({
    initialEntry: `/kraftmuaythai/${OFFERINGS.pt._id}`,
    session,
  });

  expect(screen.getByText(m.site_offering_one_to_one({}, sv))).toBeTruthy();
  expect(screen.getByText(m.site_offering_no_sessions({}, sv))).toBeTruthy();
  expect(screen.queryByText(m.site_offering_when({}, sv))).toBeNull();
});

test("an offering's description stands in for a missing summary; old addresses move", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld({
    offerings: [{ ...OFFERINGS.beginners, summary: { en: "", sv: "" } }],
  });
  await using session = visitorSession(world);
  await using app = await renderApp({
    initialEntry: `/elin-muaythai/${OFFERINGS.beginners._id}`,
    session,
  });

  expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/${OFFERINGS.beginners._id}`);
  await vi.waitFor(() => {
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      "Muay Thai nybörjare, beskriven.",
    );
  });
});
