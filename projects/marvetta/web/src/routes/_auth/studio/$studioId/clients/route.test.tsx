// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import type { FakeConvexSession } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  customerId,
  answerStudio,
  bookingId,
  CUSTOMERS,
  customerDoc,
  fixedClockResource,
  OFFERINGS,
  orderId as orderIdFor,
  SESSIONS,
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
  await using _app = await renderApp({
    initialEntry: `${CLIENTS}/${customerId("nobody")}`,
    session,
  });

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

test("cancelling what's left of an order over the client panel", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  const orderId = orderIdFor("maja-course");
  session.answer(api.roster.orderToCancel, () => ({
    customer: { _id: CUSTOMERS.maja._id, name: "Maja Lind" },
    offering: { _id: OFFERINGS.intro._id, kind: "course" as const, title: OFFERINGS.intro.title },
    order: {
      _id: orderId,
      currency: "SEK" as const,
      paidAt: null,
      paymentMethod: "on_site" as const,
      refundedOre: 0,
      status: "pending" as const,
      totalOre: 120_000,
    },
    remaining: [
      {
        bookingId: bookingId("maja-course-6"),
        localDate: SESSIONS.introWednesday.localDate,
        priceOre: 20_000,
        sessionId: SESSIONS.introWednesday._id,
        startsAt: SESSIONS.introWednesday.startsAt,
        timeZone: "Europe/Stockholm",
      },
    ],
    seatCount: 6,
  }));
  session.onMutation(api.roster.cancelOrder, () => ({ cancelledBookings: 1, refundedOre: 0 }));
  const panel = `${CLIENTS}/${CUSTOMERS.maja._id}`;
  await using app = await renderApp({
    initialEntry: `${panel}/orders/${orderId}/cancel`,
    session,
  });

  const dialog = await screen.findByRole("dialog", {
    name: m.order_cancel_title({ name: "Maja Lind" }),
  });
  expect(within(dialog).getByText(m.order_cancel_unpaid())).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: m.order_cancel_confirm() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.cancelOrder)).toEqual([
      { orderId, refund: { kind: "none" }, studioId: STUDIO_ID },
    ]);
  });
  expect(await screen.findByText(m.order_cancelled({ count: 1 }))).toBeTruthy();
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(panel);
  });
});

test("an order that isn't the studio's leaves the client panel as it is", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  session.answer(api.roster.orderToCancel, () => {
    throw new ConvexError({ code: "NOT_FOUND", message: "No such orders row." });
  });
  await using _app = await renderApp({
    initialEntry: `${CLIENTS}/${CUSTOMERS.maja._id}/orders/${orderIdFor("nobody")}/cancel`,
    session,
  });

  expect(await screen.findByRole("dialog", { name: "Maja Lind" })).toBeTruthy();
  expect(
    screen.queryByRole("dialog", { name: m.order_cancel_title({ name: "Maja Lind" }) }),
  ).toBeNull();
});

test("a word where the studio id goes is a 404 before any studio query", async () => {
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: "/studio/clients", session });

  expect(screen.getByRole("heading", { level: 1, name: m.not_found_title() })).toBeTruthy();
  expect(
    session.backend.subscriptions().some((row) => JSON.stringify(row.args).includes("studioId")),
  ).toBe(false);
});

test("a malformed order id leaves the client panel as it is, without asking the backend", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  await using _app = await renderApp({
    initialEntry: `${CLIENTS}/${CUSTOMERS.maja._id}/orders/not-an-order/cancel`,
    session,
  });

  expect(await screen.findByRole("dialog", { name: "Maja Lind" })).toBeTruthy();
  expect(session.backend.subscriptions().some((row) => row.name === "roster:orderToCancel")).toBe(
    false,
  );
});
