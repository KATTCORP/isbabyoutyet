// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import { studioPageAddress } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  answerStudio,
  mineFixture,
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

/** A world whose studio has no handle yet (Hannah's case). */
function unclaimedWorld() {
  const studio = studioDoc({ handle: null });
  return studioWorld({ mine: mineFixture([studio]), settings: settingsFixture({ studio }) });
}

function settingsUrl(section: string) {
  return `/studio/${STUDIO_ID}/settings${section}`;
}

function checkedHandles(session: ReturnType<typeof studioSession>) {
  const name = getFunctionName(api.studios.checkHandle);
  return session.backend
    .subscriptions()
    .filter((subscription) => subscription.name === name)
    .map((subscription) => subscription.args["handle"]);
}

test("settings open on the studio section, with tabs for every section", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: settingsUrl(""), session });

  expect(screen.getByRole("heading", { level: 1, name: m.settings_title() })).toBeTruthy();
  const tabs = screen.getByRole("navigation", { name: m.settings_nav_label() });
  expect([...tabs.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([
    settingsUrl(""),
    settingsUrl("/address"),
    settingsUrl("/look"),
    settingsUrl("/website"),
    settingsUrl("/booking"),
  ]);
  await vi.waitFor(() => {
    expect(document.title).toBe(m.settings_meta_title());
  });
});

test("saving the studio section sends the whole settings object for this studio", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: settingsUrl(""), session });

  fireEvent.change(screen.getByLabelText(m.settings_name_label()), {
    target: { value: "Kraft Thaiboxning" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));

  expect(await screen.findByText(m.settings_saved())).toBeTruthy();
  const sent = sentMutations(session, api.studios.updateSettings);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    settings: { accent: "clay", name: "Kraft Thaiboxning", theme: "fightnight" },
    studioId: STUDIO_ID,
  });
});

test("a failed save says why in the coach's language", async () => {
  await using session = studioSession();
  session.onMutation(api.studios.updateSettings, () => {
    throw new ConvexError({ code: "INVALID_INPUT", message: "bad" });
  });
  await using _app = await renderApp({ initialEntry: settingsUrl("/look"), session });

  fireEvent.click(screen.getByRole("radio", { name: m.accent_forest() }));
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));

  expect(await screen.findByText(m.error_invalid_input())).toBeTruthy();
});

test("the look section saves the picked style and colour", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: settingsUrl("/look"), session });

  fireEvent.click(screen.getByRole("radio", { name: new RegExp(m.theme_pool()) }));
  fireEvent.click(screen.getByRole("radio", { name: m.accent_teal() }));
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.studios.updateSettings)[0]).toMatchObject({
      settings: { accent: "teal", theme: "pool" },
    });
  });
});

test("the address section checks what is typed through the URL and renames the studio", async () => {
  await using session = studioSession();
  await using app = await renderApp({ initialEntry: settingsUrl("/address"), session });

  // A claimed studio starts from its own name; nothing is suggested.
  expect(app.router.state.location.search).toEqual({});
  fireEvent.change(screen.getByLabelText(m.handle_label()), { target: { value: "Kraft-Sthlm" } });

  await vi.waitFor(() => {
    expect(app.router.state.location.search).toEqual({ handle: "kraft-sthlm" });
  });
  expect(
    await screen.findByText(m.handle_available({ address: studioPageAddress("kraft-sthlm") })),
  ).toBeTruthy();
  expect(checkedHandles(session)).toContain("kraft-sthlm");

  fireEvent.click(screen.getByRole("button", { name: m.settings_address_rename() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.studios.claimHandle)).toEqual([
      { handle: "kraft-sthlm", studioId: STUDIO_ID },
    ]);
  });
});

test("a taken name can't be claimed", async () => {
  await using session = studioSession();
  await using _app = await renderApp({
    initialEntry: settingsUrl("/address?handle=taken"),
    session,
  });

  expect(screen.getByText(m.handle_problem_taken())).toBeTruthy();
  expect(
    screen.getByRole("button", { name: m.settings_address_rename() }).hasAttribute("disabled"),
  ).toBe(true);
});

test("a studio without a handle starts from the suggested one and claims it", async () => {
  await using session = studioSession(unclaimedWorld());
  session.onMutation(api.studios.claimHandle, (args) => ({ handle: args.handle }));
  await using app = await renderApp({ initialEntry: settingsUrl("/address"), session });

  expect(app.router.state.location.search).toEqual({ handle: "kraft-muay-thai" });
  expect(screen.getByRole("heading", { name: m.settings_address_claim_title() })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.settings_address_claim() }));

  expect(
    await screen.findByText(m.handle_claimed({ address: studioPageAddress("kraft-muay-thai") })),
  ).toBeTruthy();
  expect(sentMutations(session, api.studios.claimHandle)).toEqual([
    { handle: "kraft-muay-thai", studioId: STUDIO_ID },
  ]);
});

test("the website section saves the page content", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: settingsUrl("/website"), session });

  fireEvent.click(screen.getByRole("button", { name: m.settings_faq_add() }));
  fireEvent.click(
    screen.getByRole("button", {
      name: m.settings_item_remove({ item: m.settings_faq_item({ number: 2 }) }),
    }),
  );
  fireEvent.change(
    screen.getByLabelText(
      m.settings_in_language({ field: m.settings_bio_label(), language: m.settings_language_en() }),
    ),
    { target: { value: "New bio" } },
  );
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.studios.updatePage)).toHaveLength(1);
  });
  expect(sentMutations(session, api.studios.updatePage)[0]).toMatchObject({
    page: { bio: { en: "New bio" }, faq: settingsFixture().page.faq },
    studioId: STUDIO_ID,
  });
});

test("opening a paused studio again, and a failure to, both say so", async () => {
  const studio = studioDoc({ bookingState: "paused" });
  await using session = studioSession(
    studioWorld({ mine: mineFixture([studio]), settings: settingsFixture({ studio }) }),
  );
  session.onMutation(api.studios.setBookingState, () => {
    throw new ConvexError({ code: "DEMO_LIMIT_REACHED", message: "demo" });
  });
  await using _app = await renderApp({ initialEntry: settingsUrl("/booking"), session });

  fireEvent.click(screen.getByRole("button", { name: m.settings_booking_resume() }));
  expect(await screen.findByText(m.error_demo_limit())).toBeTruthy();

  session.onMutation(api.studios.setBookingState, () => null);
  // The button is busy until the failed attempt settles.
  const resume = await vi.waitFor(() =>
    screen.getByRole("button", { name: m.settings_booking_resume() }),
  );
  fireEvent.click(resume);
  expect(await screen.findByText(m.settings_booking_opened_toast())).toBeTruthy();
});

// Last on purpose: after its confirmation dialog, the next whole-app render in
// this file hangs in React's event dispatch (the root document's <body> is a
// singleton the portal leaves nodes in), so nothing renders after it.
test("the booking section saves the window and pauses booking", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: settingsUrl("/booking"), session });

  fireEvent.click(screen.getByRole("button", { name: m.settings_window_hours({ hours: 12 }) }));
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));
  await vi.waitFor(() => {
    expect(sentMutations(session, api.studios.updateSettings)[0]).toMatchObject({
      settings: { cancellationWindowHours: 12 },
    });
  });

  fireEvent.click(screen.getByRole("button", { name: m.settings_booking_pause() }));
  const confirm = (await screen.findAllByRole("button", { name: m.settings_booking_pause() })).find(
    (button) => button.closest("[role=alertdialog]"),
  );
  fireEvent.click(confirm!);

  expect(await screen.findByText(m.settings_booking_paused_toast())).toBeTruthy();
  // The confirmation closes as the pause starts.
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(sentMutations(session, api.studios.setBookingState)).toEqual([
    { bookingState: "paused", studioId: STUDIO_ID },
  ]);
});
