// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import type { HandleCheck } from "@/components/manage/handle-form";
import { AddressView } from "@/components/manage/settings/address-view";
import { studioPageAddress } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { settingsFixture, studioDoc } from "@/test/studioFixtures";

const AVAILABLE: HandleCheck = { available: true, handle: "kraft-sthlm" };

function renderAddress(opts: {
  check: HandleCheck;
  checkedHandle: string;
  settings: ReturnType<typeof settingsFixture>;
}) {
  const onClaim = vi.fn<(handle: string) => Promise<void>>().mockResolvedValue(undefined);
  const onHandleChange = vi.fn<(handle: string) => void>();
  return renderWithRouter(
    <AddressView
      check={opts.check}
      checkedHandle={opts.checkedHandle}
      onClaim={onClaim}
      onHandleChange={onHandleChange}
      settings={opts.settings}
    />,
  ).then((view) => Object.assign(view, { onClaim, onHandleChange }));
}

function handleInput() {
  return screen.getByLabelText<HTMLInputElement>(m.handle_label());
}

function submitButton(name: string) {
  return screen.getByRole("button", { name });
}

test("a claimed studio shows its address, its permanent link and every earlier name", async () => {
  using _view = await renderAddress({
    check: AVAILABLE,
    checkedHandle: "",
    settings: settingsFixture(),
  });

  expect(screen.getByRole("heading", { name: m.settings_address_rename_title() })).toBeTruthy();
  expect(
    screen.getByText(m.settings_address_placeholder({ address: studioPageAddress("c-k7m2qp") })),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: m.settings_address_open() }).getAttribute("href")).toBe(
    "/kraftmuaythai",
  );
  expect(screen.getAllByText(m.settings_address_redirect_note()).length).toBeGreaterThan(0);
  // History, newest first: the current name, then the old one that redirects.
  const items = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(items[0]).toContain(studioPageAddress("kraftmuaythai"));
  expect(items[0]).toContain(m.settings_address_history_current());
  expect(items[1]).toContain(studioPageAddress("elin-muaythai"));
  expect(items[1]).toContain(m.settings_address_history_redirects());
  // The box starts at the current name, which can't be "changed" to itself.
  expect(handleInput().value).toBe("kraftmuaythai");
  expect(screen.getByText(m.handle_current())).toBeTruthy();
  expect(submitButton(m.settings_address_rename()).hasAttribute("disabled")).toBe(true);
});

test("typing asks the route to check, and waits for the check that matches the box", async () => {
  using view = await renderAddress({
    check: AVAILABLE,
    checkedHandle: "",
    settings: settingsFixture(),
  });

  fireEvent.change(handleInput(), { target: { value: " Kraft-STHLM " } });

  expect(view.onHandleChange).toHaveBeenLastCalledWith("kraft-sthlm");
  // The check in hand is for another value: still checking.
  expect(screen.getByText(m.handle_checking())).toBeTruthy();
  expect(submitButton(m.settings_address_rename()).hasAttribute("disabled")).toBe(true);

  fireEvent.change(handleInput(), { target: { value: "" } });
  expect(screen.getByText(m.handle_hint())).toBeTruthy();
});

test("an available name can be claimed", async () => {
  const studio = studioDoc({ handle: null });
  using view = await renderAddress({
    check: AVAILABLE,
    checkedHandle: "kraft-sthlm",
    settings: settingsFixture({ studio }),
  });

  expect(screen.getByRole("heading", { name: m.settings_address_claim_title() })).toBeTruthy();
  // No earlier names and no separate permanent-link note before a claim.
  expect(screen.queryByText(m.settings_address_history_title())).toBeNull();
  expect(screen.getByRole("link", { name: m.settings_address_open() }).getAttribute("href")).toBe(
    "/c-k7m2qp",
  );
  expect(handleInput().value).toBe("kraft-sthlm");
  expect(
    screen.getByText(m.handle_available({ address: studioPageAddress("kraft-sthlm") })),
  ).toBeTruthy();

  fireEvent.click(submitButton(m.settings_address_claim()));

  await vi.waitFor(() => {
    expect(view.onClaim).toHaveBeenCalledWith("kraft-sthlm");
  });
});

test("a name that can't be used says why and can't be claimed", async () => {
  using _view = await renderAddress({
    check: { available: false, problem: "taken" },
    checkedHandle: "taken",
    settings: settingsFixture({ studio: studioDoc({ handle: null }) }),
  });

  expect(screen.getByText(m.handle_problem_taken())).toBeTruthy();
  expect(submitButton(m.settings_address_claim()).hasAttribute("disabled")).toBe(true);
});
