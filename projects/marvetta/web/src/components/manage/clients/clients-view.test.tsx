// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ClientsView } from "@/components/manage/clients/clients-view";
import type { ClientsViewProps } from "@/components/manage/clients/clients-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { CUSTOMERS, FIXTURE_NOW, STUDIO_ID } from "@/test/studioFixtures";

function props(overrides: Partial<ClientsViewProps> = {}): ClientsViewProps {
  return {
    clients: Object.values(CUSTOMERS),
    currency: "SEK",
    hasMore: false,
    loadingMore: false,
    now: FIXTURE_NOW,
    onLoadMore: vi.fn<() => void>(),
    onQueryChange: vi.fn<(query: string) => void>(),
    onSortChange: vi.fn<ClientsViewProps["onSortChange"]>(),
    query: "",
    sort: "name",
    studioId: STUDIO_ID,
    ...overrides,
  };
}

function rowNames() {
  return within(screen.getAllByRole("list").at(-1)!)
    .getAllByRole("link")
    .map((link) => link.querySelector(".font-medium")?.textContent);
}

test("the list sums up the clients and opens each one with the search kept", async () => {
  using _view = await renderWithRouter(<ClientsView {...props({ query: "", sort: "value" })} />);

  expect(screen.getByRole("heading", { level: 1, name: m.clients_title() })).toBeTruthy();
  expect(
    screen.getByText(m.clients_stat_clients(), { selector: "dt" }).nextElementSibling?.textContent,
  ).toBe("3");
  expect(
    screen.getByText(m.clients_stat_consent(), { selector: "dt" }).nextElementSibling?.textContent,
  ).toBe("1");
  expect(rowNames()).toEqual(["Maja Lind", "Sam Okafor", "Johan Berg"]);
  const maja = screen.getByRole("link", { name: /Maja Lind/ });
  expect(maja.getAttribute("href")).toBe(
    `/studio/${STUDIO_ID}/clients/${CUSTOMERS.maja._id}?q=&sort=value`,
  );
  expect(within(maja).getByRole("img", { name: m.clients_has_notes() })).toBeTruthy();
  expect(within(maja).getByRole("img", { name: m.clients_consent() })).toBeTruthy();
  // Johan has never been to a session.
  expect(
    within(screen.getByRole("link", { name: /Johan Berg/ })).getAllByText(m.clients_never_visited())
      .length,
  ).toBeGreaterThan(0);
  expect(
    screen.getByRole("link", { name: m.clients_sort_value() }).getAttribute("aria-current"),
  ).toBe("true");
  expect(screen.getByText(m.clients_showing({ shown: 3, total: 3 }))).toBeTruthy();
});

test("typing searches through the URL, and clearing empties the box", async () => {
  const view = props({ query: "maja" });
  using _view = await renderWithRouter(<ClientsView {...view} />);

  expect(rowNames()).toEqual(["Maja Lind"]);
  const box = screen.getByRole("searchbox", { name: m.clients_search_label() });
  fireEvent.change(box, { target: { value: "maja l" } });
  expect(view.onQueryChange).toHaveBeenLastCalledWith("maja l");

  fireEvent.click(screen.getByRole("button", { name: m.clients_clear_search() }));
  expect(view.onQueryChange).toHaveBeenLastCalledWith("");
  expect(box).toHaveProperty("value", "");
});

test("a search nobody matches says so and offers to clear it", async () => {
  const view = props({ query: "zlatan" });
  using _view = await renderWithRouter(<ClientsView {...view} />);

  expect(screen.getByText(m.clients_no_match_title({ query: "zlatan" }))).toBeTruthy();
  const clear = screen.getAllByRole("button", { name: m.clients_clear_search() }).at(-1)!;
  fireEvent.click(clear);
  expect(view.onQueryChange).toHaveBeenCalledWith("");
});

test("the phone's sort picker changes the sort", async () => {
  const view = props();
  using _view = await renderWithRouter(<ClientsView {...view} />);

  fireEvent.change(screen.getByRole("combobox"), { target: { value: "recent" } });
  expect(view.onSortChange).toHaveBeenCalledWith("recent");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "shoe-size" } });
  expect(view.onSortChange).toHaveBeenCalledTimes(1);
});

test("more pages load on request, busy while they come", async () => {
  const view = props({ hasMore: true });
  using _view = await renderWithRouter(<ClientsView {...view} />);

  expect(
    screen.getByText(m.clients_stat_clients(), { selector: "dt" }).nextElementSibling?.textContent,
  ).toBe("3+");
  fireEvent.click(screen.getByRole("button", { name: m.clients_load_more() }));
  expect(view.onLoadMore).toHaveBeenCalledOnce();
});

test("the load-more button is busy while the next page loads", async () => {
  using _view = await renderWithRouter(
    <ClientsView {...props({ hasMore: true, loadingMore: true })} />,
  );

  // The spinner adds its own label to the button's name.
  const button = screen.getByText(m.clients_load_more()).closest("button");
  expect(button?.getAttribute("aria-busy")).toBe("true");
  expect(button?.hasAttribute("disabled")).toBe(true);
});

test("a studio without clients points at its offerings", async () => {
  using _view = await renderWithRouter(<ClientsView {...props({ clients: [] })} />);

  expect(screen.getByText(m.clients_empty_title())).toBeTruthy();
  expect(screen.getByRole("link", { name: m.clients_empty_action() }).getAttribute("href")).toBe(
    `/studio/${STUDIO_ID}/offerings`,
  );
  expect(screen.queryByRole("searchbox")).toBeNull();
});
