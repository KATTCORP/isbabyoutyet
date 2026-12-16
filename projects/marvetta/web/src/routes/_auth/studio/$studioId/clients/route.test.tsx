// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import type { FakeConvexSession } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  answerStudio,
  CUSTOMERS,
  customerDoc,
  fixedClockResource,
  STUDIO_ID,
  studioWorld,
} from "@/test/studioFixtures";
import type { StudioWorld } from "@/test/studioFixtures";

const CLIENTS = `/studio/${STUDIO_ID}/clients`;

function studioSession(world: StudioWorld = studioWorld()) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, world);
  return session;
}

/** The args the page subscribed `clients.list` with. */
function listArgs(session: FakeConvexSession) {
  return session.backend
    .subscriptions()
    .filter((subscription) => subscription.name === "clients:list")
    .map((subscription) => subscription.args);
}

function rowNames() {
  return screen
    .getAllByRole("link", { name: /@example\.com/ })
    .map((link) => link.querySelector(".font-medium")?.textContent);
}

test("the client list loads everyone by name in one page and keeps the URL clean", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using app = await renderApp({ initialEntry: CLIENTS, session });

  expect(screen.getByRole("heading", { level: 1, name: m.clients_title() })).toBeTruthy();
  expect(rowNames()).toEqual(["Johan Berg", "Maja Lind", "Sam Okafor"]);
  expect(listArgs(session)).toEqual([
    {
      order: "name",
      paginationOpts: { cursor: null, numItems: 200 },
      studioId: STUDIO_ID,
    },
  ]);
  expect(app.router.state.location.href).toBe(CLIENTS);
  await vi.waitFor(() => {
    expect(document.title).toBe(m.clients_meta_title());
  });
});

test("sorting by newest loads newest first; other sorts reorder what's loaded", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using app = await renderApp({ initialEntry: `${CLIENTS}?sort=newest`, session });

  expect(listArgs(session).map((args) => args["order"])).toContain("newest");
  expect(rowNames()[0]).toBe("Johan Berg");

  fireEvent.click(screen.getByRole("link", { name: m.clients_sort_value() }));
  await vi.waitFor(() => {
    expect(rowNames()).toEqual(["Maja Lind", "Sam Okafor", "Johan Berg"]);
  });
  expect(app.router.state.location.search).toEqual({ sort: "value" });

  fireEvent.change(screen.getByRole("combobox"), { target: { value: "bookings" } });
  await vi.waitFor(() => {
    expect(app.router.state.location.search).toEqual({ sort: "bookings" });
  });
});

test("typing searches the list and puts the search in the URL", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using app = await renderApp({ initialEntry: CLIENTS, session });

  fireEvent.change(screen.getByRole("searchbox", { name: m.clients_search_label() }), {
    target: { value: "sam" },
  });

  await vi.waitFor(() => {
    expect(rowNames()).toEqual(["Sam Okafor"]);
  });
  expect(app.router.state.location.search).toEqual({ q: "sam" });
});

test("a client opens over the list, saves notes, and closes back to the same search", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using app = await renderApp({ initialEntry: `${CLIENTS}?q=maja`, session });

  fireEvent.click(screen.getByRole("link", { name: /Maja Lind/ }));
  const dialog = await screen.findByRole("dialog");
  expect(app.router.state.location.pathname).toBe(`${CLIENTS}/${CUSTOMERS.maja._id}`);
  expect(within(dialog).getByRole("heading", { name: "Maja Lind" })).toBeTruthy();

  const notes = within(dialog).getByRole("textbox", { name: m.client_notes_title() });
  fireEvent.change(notes, { target: { value: "Knee is fine now." } });
  fireEvent.click(within(dialog).getByRole("button", { name: m.client_notes_save() }));
  await vi.waitFor(() => {
    expect(sentMutations(session, api.clients.updateNotes)).toEqual([
      { customerId: CUSTOMERS.maja._id, notes: "Knee is fine now.", studioId: STUDIO_ID },
    ]);
  });
  expect(await screen.findByText(m.client_notes_saved())).toBeTruthy();

  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(CLIENTS);
  });
  expect(app.router.state.location.search).toEqual({ q: "maja" });
});

test("a failed save keeps the panel open and says why", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  session.onMutation(api.clients.updateNotes, () => {
    throw new Error("network down");
  });
  await using app = await renderApp({
    initialEntry: `${CLIENTS}/${CUSTOMERS.sam._id}`,
    session,
  });

  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByRole("textbox", { name: m.client_notes_title() }), {
    target: { value: "Prefers English." },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: m.client_notes_save() }));

  expect(await screen.findByText(m.form_submit_failed())).toBeTruthy();
  expect(app.router.state.location.pathname).toBe(`${CLIENTS}/${CUSTOMERS.sam._id}`);
});

test("a client of another studio, or no client at all, is a 404", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `${CLIENTS}/customer-nobody`, session });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
});

test("a malformed client id is a 404 without asking the backend", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `${CLIENTS}/not%20an%20id`, session });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
  expect(session.backend.subscriptions().some((row) => row.name === "clients:get")).toBe(false);
});

test("a big studio loads its clients a page at a time", async () => {
  using _clock = fixedClockResource();
  const many = Array.from({ length: 205 }, (_, index) =>
    customerDoc(`client-${String(index).padStart(3, "0")}`),
  );
  await using session = studioSession(studioWorld({ clients: many }));
  await using _app = await renderApp({ initialEntry: CLIENTS, session });

  expect(screen.getByText(m.clients_showing({ shown: 200, total: 200 }))).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.clients_load_more() }));

  expect(await screen.findByText(m.clients_showing({ shown: 205, total: 205 }))).toBeTruthy();
  expect(screen.queryByRole("button", { name: m.clients_load_more() })).toBeNull();
});
