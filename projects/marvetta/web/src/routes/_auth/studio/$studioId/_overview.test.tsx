// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  OTHER_STUDIO_ID,
  answerStudio,
  fixedClockResource,
  settingsFixture,
  STUDIO_ID,
  studioDoc,
  studioWorld,
} from "@/test/studioFixtures";

function studioSession(world = studioWorld()) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, world);
  return session;
}

test("the overview greets the coach and shows today, the numbers and who is queueing", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `/studio/${STUDIO_ID}`, session });

  expect(
    screen.getByRole("heading", {
      level: 1,
      name: m.dashboard_greeting_morning({ name: "Sophie" }),
    }),
  ).toBeTruthy();
  expect(screen.getByText(m.dashboard_today_many({ booked: 12, count: 2 }))).toBeTruthy();
  const today = screen.getByRole("heading", { name: m.dashboard_today() }).closest("section");
  expect(within(today!).getByText("Muay Thai for beginners")).toBeTruthy();
  const queues = screen.getByRole("heading", { name: m.dashboard_queues() }).closest("section");
  expect(within(queues!).getByText("Women's training")).toBeTruthy();
  expect(within(queues!).getByText(m.session_full())).toBeTruthy();
  await vi.waitFor(() => {
    expect(document.title).toBe(m.dashboard_meta_title());
  });
});

test("a paused studio can open booking again from the overview", async () => {
  using _clock = fixedClockResource();
  const studio = studioDoc({ bookingState: "paused" });
  await using session = studioSession(studioWorld({ settings: settingsFixture({ studio }) }));
  await using _app = await renderApp({ initialEntry: `/studio/${STUDIO_ID}`, session });

  fireEvent.click(screen.getByRole("button", { name: m.dashboard_resume_booking() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.studios.setBookingState)).toEqual([
      { bookingState: "open", studioId: STUDIO_ID },
    ]);
  });
});

test("someone else's studio is a 404", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `/studio/${OTHER_STUDIO_ID}`, session });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
});

test("signed out, a studio page sends the coach to login and back", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  answerStudio(session, studioWorld());
  await using app = await renderApp({ initialEntry: `/studio/${STUDIO_ID}`, session });

  expect(app.router.state.location.pathname).toBe("/auth/login");
  expect(app.router.state.location.search).toEqual({ redirect: `/studio/${STUDIO_ID}` });
});
