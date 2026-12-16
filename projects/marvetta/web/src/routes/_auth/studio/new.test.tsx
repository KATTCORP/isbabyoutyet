// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  answerStudio,
  fakeId,
  fixedClockResource,
  mineFixture,
  settingsFixture,
  statsFixture,
  studioDoc,
  studioWorld,
} from "@/test/studioFixtures";

const NEW_ID = fakeId<"studios">("yoga-loft");

/** Sophie without a studio; `studios.create` makes Åsa's Yoga Loft. */
function onboardingSession() {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  const created = studioDoc({
    _id: NEW_ID,
    accent: "clay",
    handle: null,
    name: "Yoga Loft",
    placeholderId: "c-9xk2mp",
    theme: "sunrise",
  });
  const world = studioWorld({
    clients: [],
    mine: [],
    rows: [],
    settings: settingsFixture({ studio: created, suggestedHandle: "yoga-loft" }),
    stats: statsFixture({ attendanceRate: null, fillRate: null, today: [] }),
  });
  answerStudio(session, world);
  session.onMutation(api.studios.create, () => {
    world.mine = mineFixture([created]);
    return { placeholderId: "c-9xk2mp", studioId: NEW_ID, suggestedHandle: "yoga-loft" };
  });
  return Object.assign(session, { world });
}

test("creating a studio ends on its overview with its address to claim", async () => {
  using _clock = fixedClockResource();
  await using session = onboardingSession();
  session.onMutation(api.studios.claimHandle, (args) => ({ handle: args.handle }));
  await using app = await renderApp({ initialEntry: "/studio/new", session });
  await vi.waitFor(() => {
    expect(document.title).toBe(m.onboarding_meta_title());
  });

  fireEvent.change(screen.getByLabelText(m.onboarding_name_label()), {
    target: { value: "Yoga Loft" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.onboarding_create() }));

  const dialog = await screen.findByRole("dialog");
  expect(sentMutations(session, api.studios.create)).toEqual([
    {
      currency: "SEK",
      defaultLocale: "en-GB",
      languages: ["en-GB"],
      name: "Yoga Loft",
      timeZone: "Europe/Stockholm",
    },
  ]);
  expect(app.router.state.location.pathname).toBe(`/studio/${NEW_ID}/welcome`);
  expect(app.router.state.location.search).toEqual({ handle: "yoga-loft" });
  expect(within(dialog).getByText(m.welcome_title({ name: "Yoga Loft" }))).toBeTruthy();
  expect(
    await within(dialog).findByText(m.handle_available({ address: "marvetta.com/yoga-loft" })),
  ).toBeTruthy();

  // Try a name that's taken, then one that's free.
  const field = within(dialog).getByLabelText(m.handle_label());
  fireEvent.change(field, { target: { value: "Taken" } });
  expect(await within(dialog).findByText(m.handle_problem_taken())).toBeTruthy();
  expect(app.router.state.location.search).toEqual({ handle: "taken" });
  const claim = within(dialog).getByRole("button", { name: m.welcome_claim() });
  expect(claim.hasAttribute("disabled")).toBe(true);
  fireEvent.change(field, { target: { value: "loft-yoga" } });
  await within(dialog).findByText(m.handle_available({ address: "marvetta.com/loft-yoga" }));
  fireEvent.click(claim);

  await vi.waitFor(() => {
    expect(sentMutations(session, api.studios.claimHandle)).toEqual([
      { handle: "loft-yoga", studioId: NEW_ID },
    ]);
  });
  expect(
    await screen.findByText(m.handle_claimed({ address: "marvetta.com/loft-yoga" })),
  ).toBeTruthy();
});

test("claiming can wait: Later closes the step onto the overview", async () => {
  using _clock = fixedClockResource();
  await using session = onboardingSession();
  session.world.mine = mineFixture([session.world.settings.studio]);
  await using app = await renderApp({
    initialEntry: `/studio/${NEW_ID}/welcome?handle=yoga-loft`,
    session,
  });

  fireEvent.click(await screen.findByRole("button", { name: m.welcome_later() }));

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/studio/${NEW_ID}`);
  });
  expect(sentMutations(session, api.studios.claimHandle)).toEqual([]);
});

test("a failed create says why and stays on the form", async () => {
  await using session = onboardingSession();
  session.onMutation(api.studios.create, () => {
    throw new ConvexError({ code: "INVALID_INPUT", message: "Unknown time zone" });
  });
  await using app = await renderApp({ initialEntry: "/studio/new", session });

  fireEvent.change(screen.getByLabelText(m.onboarding_name_label()), {
    target: { value: "Yoga Loft" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.onboarding_create() }));

  expect(await screen.findByText(m.error_invalid_input())).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/studio/new");
});
