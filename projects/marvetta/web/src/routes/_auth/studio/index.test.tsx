// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { expect, test } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import { answerStudio, fixedClockResource, STUDIO_ID, studioWorld } from "@/test/studioFixtures";

test("signing in lands on the coach's studio", async () => {
  using _clock = fixedClockResource();
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, studioWorld());
  await using app = await renderApp({ initialEntry: "/studio", session });

  expect(app.router.state.location.pathname).toBe(`/studio/${STUDIO_ID}`);
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: m.dashboard_greeting_morning({ name: "Sophie" }),
    }),
  ).toBeTruthy();
});

test("a coach without a studio starts onboarding", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  session.answer(api.studios.mine, () => []);
  await using app = await renderApp({ initialEntry: "/studio", session });

  expect(app.router.state.location.pathname).toBe("/studio/new");
  expect(
    screen.getByRole("heading", { level: 1, name: m.onboarding_title({ name: "Sophie" }) }),
  ).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Back to/ })).toBeNull();
});
