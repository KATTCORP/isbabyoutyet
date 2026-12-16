// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  allRows,
  answerStudio,
  FIXTURE_NOW,
  fixedClockResource,
  OFFERINGS,
  offeringDoc,
  offeringId,
  scheduleRow,
  settingsFixture,
  studioDoc,
  sessionDoc,
  STUDIO_ID,
  studioWorld,
} from "@/test/studioFixtures";

const OFFERINGS_PATH = `/studio/${STUDIO_ID}/offerings`;

function studioSession(world = studioWorld()) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, world);
  return session;
}

/** A free PT slot on Thursday, so there is something to remove. */
const FREE_SLOT = sessionDoc({
  bookedCount: 0,
  days: 2,
  key: "pt-free",
  offering: OFFERINGS.pt,
  overrides: {},
  time: "12:00",
});

async function openSheet() {
  return within(await screen.findByRole("dialog"));
}

function fill(scope: ReturnType<typeof within>, opts: { label: string; value: string }) {
  fireEvent.change(scope.getAllByLabelText(opts.label)[0]!, { target: { value: opts.value } });
}

test("the catalogue groups offerings by kind, drafts marked, with the archive a tab away", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using app = await renderApp({ initialEntry: OFFERINGS_PATH, session });

  expect(screen.getByRole("heading", { level: 1, name: m.offerings_title() })).toBeTruthy();
  const classes = screen.getByRole("heading", { level: 2, name: /^Classes/ }).closest("section");
  expect(within(classes!).getByText("Muay Thai for beginners")).toBeTruthy();
  expect(within(classes!).getByText(m.offering_status_draft())).toBeTruthy();
  expect(screen.queryByText("Summer bootcamp")).toBeNull();
  expect(
    session.backend.subscriptions().find((row) => row.name === "offerings:list")?.args,
  ).toEqual({ now: FIXTURE_NOW, studioId: STUDIO_ID });

  fireEvent.click(screen.getByRole("link", { name: /Archived/ }));

  expect(await screen.findByText("Summer bootcamp")).toBeTruthy();
  expect(app.router.state.location.search).toEqual({ show: "archived" });
  expect(screen.queryByText("Muay Thai for beginners")).toBeNull();
});

test("a new class is saved as a draft and its editor opens", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  session.onMutation(api.offerings.create, () => OFFERINGS.draft._id);
  await using app = await renderApp({ initialEntry: `${OFFERINGS_PATH}/new/class`, session });

  const sheet = await openSheet();
  expect(sheet.getByRole("heading", { name: m.offerings_new_class() })).toBeTruthy();
  // Nothing filled in: the title and price are asked for.
  fill(sheet, { label: m.offering_price_session_label(), value: "" });
  fireEvent.click(sheet.getByRole("button", { name: m.offering_create_draft() }));
  expect(await sheet.findByText(m.offering_validation_title())).toBeTruthy();
  expect(sheet.getByText(m.offering_validation_price())).toBeTruthy();

  fill(sheet, { label: m.offering_title_label(), value: " Sparring night " });
  fill(sheet, { label: m.offering_price_session_label(), value: "189,50" });
  fill(sheet, { label: m.offering_capacity_label(), value: "20" });
  // Tags become chips on Enter; Backspace in the empty field takes the last one off.
  const tagInput = sheet.getByLabelText(m.offering_tags_label());
  fireEvent.change(tagInput, { target: { value: "kids" } });
  fireEvent.keyDown(tagInput, { key: "Enter" });
  fireEvent.change(tagInput, { target: { value: "" } });
  fireEvent.keyDown(tagInput, { key: "Backspace" });
  fireEvent.change(tagInput, { target: { value: "beginners" } });
  fireEvent.keyDown(tagInput, { key: "," });
  expect(sheet.getByText("beginners")).toBeTruthy();
  fireEvent.click(sheet.getByRole("button", { name: m.offering_tag_remove({ tag: "beginners" }) }));
  expect(sheet.queryByText("beginners")).toBeNull();
  // A pasted list fills up to ten; then the field says that's the most.
  fireEvent.change(tagInput, { target: { value: "a,b,c,d,e,f,g,h,i,j,k" } });
  fireEvent.keyDown(tagInput, { key: "Enter" });
  expect(tagInput.hasAttribute("disabled")).toBe(true);
  expect(tagInput.getAttribute("placeholder")).toBe(m.offering_tags_full({ max: 10 }));
  for (const tag of ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]) {
    fireEvent.click(sheet.getByRole("button", { name: m.offering_tag_remove({ tag }) }));
  }
  // Backspace only takes a chip off when nothing is typed.
  fireEvent.change(tagInput, { target: { value: "x" } });
  fireEvent.keyDown(tagInput, { key: "Backspace" });
  fireEvent.keyDown(tagInput, { key: "Tab" });
  fireEvent.change(tagInput, { target: { value: "" } });
  // What's still typed when saving is added too, split on commas.
  fill(sheet, { label: m.offering_tags_label(), value: "sparring, , evening" });
  fireEvent.change(sheet.getByLabelText(m.offering_weekday_label()), { target: { value: "5" } });
  fill(sheet, { label: m.offering_start_label(), value: "19:15" });
  fireEvent.click(sheet.getByRole("button", { name: m.offering_create_draft() }));

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`${OFFERINGS_PATH}/${OFFERINGS.draft._id}`);
  });
  expect(sentMutations(session, api.offerings.create)).toEqual([
    {
      kind: "class",
      offering: {
        capacity: 20,
        description: { en: "", sv: "" },
        durationMinutes: 60,
        level: "allLevels",
        priceOre: 18_950,
        summary: { en: "", sv: "" },
        tags: ["sparring", "evening"],
        // Kraft writes Swedish first, so its tab is the first one.
        title: { en: "", sv: "Sparring night" },
        weekly: { startLocal: "19:15", weekday: 5 },
      },
      studioId: STUDIO_ID,
    },
  ]);
  expect(await screen.findByText(m.offering_created())).toBeTruthy();
});

test("an unknown kind of offering is a 404", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `${OFFERINGS_PATH}/new/retreat`, session });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
});

test("a draft class is edited and published from its editor", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  session.onMutation(api.offerings.publish, () => ({ sessionsCreated: 12 }));
  await using _app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${OFFERINGS.draft._id}`,
    session,
  });

  const sheet = await openSheet();
  expect(sheet.getByRole("heading", { name: "Kids' Muay Thai" })).toBeTruthy();
  expect(sheet.getByText(m.offering_hint_draft())).toBeTruthy();
  expect(sheet.getByText(m.offering_generated_hint())).toBeTruthy();

  fill(sheet, { label: m.offering_duration_label(), value: "45" });
  fireEvent.click(sheet.getByRole("button", { name: m.offering_save() }));
  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.update)).toHaveLength(1);
  });
  expect(sentMutations(session, api.offerings.update)[0]).toMatchObject({
    offering: {
      durationMinutes: 45,
      priceOre: 20_000,
      weekly: { startLocal: "18:00", weekday: 4 },
    },
    offeringId: OFFERINGS.draft._id,
  });

  fireEvent.click(sheet.getByRole("button", { name: m.offering_publish() }));
  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.publish)).toEqual([
      { offeringId: OFFERINGS.draft._id, studioId: STUDIO_ID },
    ]);
  });
  expect(await screen.findByText(m.offering_published())).toBeTruthy();
});

test("a course lists its dates, takes new ones, and is archived after a confirm", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using _app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${OFFERINGS.intro._id}`,
    session,
  });

  const sheet = await openSheet();
  // Wednesday's course night is full, so it can't be removed.
  expect(sheet.getAllByRole("img", { name: m.offering_session_booked_hint() })).toHaveLength(1);

  fireEvent.click(sheet.getByRole("button", { name: m.offering_add_row() }));
  expect(sheet.getAllByLabelText(m.offering_date_label())).toHaveLength(2);
  fireEvent.click(sheet.getAllByRole("button", { name: m.offering_remove_row() })[1]!);
  fireEvent.click(sheet.getByRole("button", { name: m.offering_add_submit({ count: 1 }) }));
  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.addSessions)).toEqual([
      {
        offeringId: OFFERINGS.intro._id,
        sessions: [{ localDate: "2026-12-23", location: null, startLocal: "19:00" }],
        studioId: STUDIO_ID,
      },
    ]);
  });
  expect(await screen.findByText(m.offering_sessions_added({ count: 1 }))).toBeTruthy();

  fireEvent.click(sheet.getByRole("button", { name: m.offering_archive() }));
  const confirm = within(await screen.findByRole("alertdialog"));
  fireEvent.click(confirm.getByRole("button", { name: m.offering_archive_confirm() }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.withdraw)).toEqual([
      { offeringId: OFFERINGS.intro._id, status: "archived", studioId: STUDIO_ID },
    ]);
  });

  expect(await screen.findByText(m.offering_archived())).toBeTruthy();

  const toDraft = sheet.getByRole("button", { name: m.offering_to_draft() });
  await vi.waitFor(() => {
    expect(toDraft.hasAttribute("disabled")).toBe(false);
  });
  fireEvent.click(toDraft);
  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.withdraw)).toHaveLength(2);
  });
  expect(await screen.findByText(m.offering_withdrawn())).toBeTruthy();
});

test("a free PT slot is removed, and a refusal shows why", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession(
    studioWorld({
      rows: [...allRows(), scheduleRow({ offering: OFFERINGS.pt, session: FREE_SLOT })],
    }),
  );
  session.onMutation(api.offerings.removeSession, () => {
    throw new ConvexError({ code: "SESSION_HAS_BOOKINGS", message: "booked" });
  });
  await using _app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${OFFERINGS.pt._id}`,
    session,
  });

  const sheet = await openSheet();
  fireEvent.click(sheet.getByRole("button", { name: /^Remove Thu/ }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.removeSession)).toEqual([
      { sessionId: FREE_SLOT._id, studioId: STUDIO_ID },
    ]);
  });
  expect(await screen.findByText(m.error_session_has_bookings())).toBeTruthy();
});

test("a link to an offering that isn't there lands on the list", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${offeringId("gone")}`,
    session,
  });

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(OFFERINGS_PATH);
  });
  expect(screen.getByRole("heading", { level: 1, name: m.offerings_title() })).toBeTruthy();
});

test("a junk offering id is a 404", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `${OFFERINGS_PATH}/not%20an%20id`, session });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
});

test("a course without dates can't be published yet", async () => {
  using _clock = fixedClockResource();
  const blank = offeringDoc("intro", {
    _id: offeringId("blank-course"),
    status: "draft",
    title: { en: "", sv: "" },
  });
  // An English-first studio, so English is the first tab.
  await using session = studioSession(
    studioWorld({
      offerings: [...Object.values(OFFERINGS), blank],
      settings: settingsFixture({ studio: studioDoc({ defaultLocale: "en-GB" }) }),
    }),
  );
  await using _app = await renderApp({ initialEntry: `${OFFERINGS_PATH}/${blank._id}`, session });

  const sheet = await openSheet();
  expect(sheet.getByRole("heading", { name: m.kind_course() })).toBeTruthy();
  expect(sheet.getByText(m.offering_dates_none())).toBeTruthy();
  expect(sheet.getByText(m.offering_publish_needs_dates())).toBeTruthy();
  expect(sheet.getByRole("button", { name: m.offering_publish() }).hasAttribute("disabled")).toBe(
    true,
  );
  expect(sheet.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
    m.locale_en_gb(),
    m.locale_sv(),
  ]);

  // A row without a date isn't sent.
  fill(sheet, { label: m.offering_date_label(), value: "" });
  fireEvent.click(sheet.getByRole("button", { name: m.offering_add_row() }));
  fireEvent.click(sheet.getByRole("button", { name: m.offering_add_submit({ count: 2 }) }));
  expect(await sheet.findByText(m.offering_validation_dates())).toBeTruthy();
  expect(sentMutations(session, api.offerings.addSessions)).toEqual([]);
});

test("an archived offering can come back as a draft", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using _app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${OFFERINGS.archived._id}`,
    session,
  });

  const archived = await openSheet();
  expect(archived.getByText(m.offering_hint_archived())).toBeTruthy();
  expect(archived.queryByRole("button", { name: m.offering_archive() })).toBeNull();
  expect(archived.getByRole("button", { name: m.offering_publish_again() })).toBeTruthy();
  fireEvent.click(archived.getByRole("button", { name: m.offering_to_draft() }));
  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.withdraw)).toEqual([
      { offeringId: OFFERINGS.archived._id, status: "draft", studioId: STUDIO_ID },
    ]);
  });
});

test("a class lists its coming sessions, cancelled ones struck through", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using _app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${OFFERINGS.beginners._id}`,
    session,
  });

  const sheet = await openSheet();
  expect(sheet.getByText(m.offering_section_generated())).toBeTruthy();
  expect(sheet.getByText("Fri 18 Dec").closest("li")?.className).toContain("line-through");
});

test("a free PT slot is removed", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession(
    studioWorld({
      rows: [...allRows(), scheduleRow({ offering: OFFERINGS.pt, session: FREE_SLOT })],
    }),
  );
  await using _app = await renderApp({
    initialEntry: `${OFFERINGS_PATH}/${OFFERINGS.pt._id}`,
    session,
  });

  const sheet = await openSheet();
  // This morning's slot is over.
  expect(sheet.getByText(m.offering_session_done())).toBeTruthy();
  fireEvent.click(sheet.getByRole("button", { name: /^Remove Thu/ }));

  expect(await screen.findByText(m.offering_session_removed())).toBeTruthy();
});

test("a studio writing in one language edits one set of fields, no language tabs", async () => {
  using _clock = fixedClockResource();
  const settings = settingsFixture();
  await using session = studioSession(
    studioWorld({
      settings: {
        ...settings,
        studio: { ...settings.studio, defaultLocale: "en-GB", languages: ["en-GB"] },
      },
    }),
  );
  session.onMutation(api.offerings.create, () => OFFERINGS.draft._id);
  await using _app = await renderApp({ initialEntry: `${OFFERINGS_PATH}/new/pt`, session });

  const sheet = await openSheet();
  expect(sheet.queryByRole("tablist")).toBeNull();
  expect(sheet.getAllByLabelText(m.offering_title_label())).toHaveLength(1);
  fill(sheet, { label: m.offering_title_label(), value: "PT 45 min" });
  fill(sheet, { label: m.offering_price_session_label(), value: "650" });
  fireEvent.click(sheet.getByRole("button", { name: m.offering_create_draft() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.offerings.create)).toEqual([
      expect.objectContaining({
        offering: expect.objectContaining({ title: { en: "PT 45 min", sv: "" } }),
      }),
    ]);
  });
});
