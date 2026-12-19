import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { expect, test, vi } from "vitest";

import { ModeToggle } from "./mode-toggle.js";
import type { ModeToggleLabels } from "./mode-toggle.js";

/** What `next-themes` reads of a `MediaQueryList` (it listens the old way). */
type MediaQueryStub = {
  addListener: () => void;
  matches: boolean;
  media: string;
  removeListener: () => void;
};

/**
 * A light device (jsdom has no `matchMedia`) and a `ModeToggle` under a
 * class-based `ThemeProvider`; on dispose the page and storage are clean again.
 */
function renderToggle(labels: ModeToggleLabels | undefined): Disposable {
  vi.stubGlobal("matchMedia", (query: string) => {
    return {
      addListener: () => undefined,
      matches: false,
      media: query,
      removeListener: () => undefined,
    } satisfies MediaQueryStub;
  });
  render(
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <ModeToggle labels={labels} />
    </ThemeProvider>,
  );
  return {
    [Symbol.dispose]() {
      cleanup();
      localStorage.clear();
      document.documentElement.removeAttribute("class");
      document.documentElement.removeAttribute("style");
      vi.unstubAllGlobals();
    },
  };
}

/** Opens the menu once the last one has closed (picking a choice closes it). */
async function openMenu(toggle: string) {
  await waitFor(() => {
    expect(screen.queryByRole("menu")).toBeNull();
  });
  fireEvent.click(screen.getByRole("button", { name: toggle }));
  return screen.findByRole("menu");
}

test("marks the current choice and switches the theme", async () => {
  using _view = renderToggle(undefined);

  await openMenu("Toggle theme");
  expect(screen.getByRole("menuitemradio", { name: "System" }).getAttribute("aria-checked")).toBe(
    "true",
  );

  fireEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(localStorage.getItem("theme")).toBe("dark");

  await openMenu("Toggle theme");
  expect(screen.getByRole("menuitemradio", { name: "Dark" }).getAttribute("aria-checked")).toBe(
    "true",
  );
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Light" }));
  expect(document.documentElement.classList.contains("light")).toBe(true);
});

test("speaks the page's language", async () => {
  using _view = renderToggle({ dark: "Mörkt", light: "Ljust", system: "Auto", toggle: "Tema" });

  await openMenu("Tema");
  expect(screen.getByRole("menuitemradio", { name: "Mörkt" })).toBeTruthy();
  expect(screen.getByRole("menuitemradio", { name: "Ljust" })).toBeTruthy();
  expect(screen.getByRole("menuitemradio", { name: "Auto" })).toBeTruthy();
});
