// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";

import { ThemeSwitcher } from "@/components/theme-switcher";
import { m } from "@/paraglide/messages";

/** The switcher under the same `ThemeProvider` settings as `routes/__root.tsx`. */
function App() {
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="system"
      disableTransitionOnChange
      enableColorScheme={false}
      enableSystem
    >
      <ThemeSwitcher />
    </ThemeProvider>
  );
}

/** What `next-themes` reads of a `MediaQueryList` (it listens the old way). */
type MediaQueryStub = {
  addListener: () => void;
  matches: boolean;
  media: string;
  removeListener: () => void;
};

/**
 * A device set to light or dark (jsdom has no `matchMedia`), and a visitor's
 * earlier pick in `localStorage`; on dispose the page and storage are clean again.
 */
function browser(options: {
  device: "light" | "dark";
  stored: "light" | "dark" | undefined;
}): Disposable {
  function matchMedia(query: string) {
    return {
      addListener: () => undefined,
      matches: options.device === "dark" && query === "(prefers-color-scheme: dark)",
      media: query,
      removeListener: () => undefined,
    } satisfies MediaQueryStub;
  }
  vi.stubGlobal("matchMedia", matchMedia);
  if (options.stored) {
    localStorage.setItem("theme", options.stored);
  }
  return {
    [Symbol.dispose]() {
      cleanup();
      localStorage.clear();
      document.documentElement.removeAttribute("data-theme");
      document.documentElement.removeAttribute("style");
      vi.unstubAllGlobals();
    },
  };
}

/** The button, named for what the page shows now and what a press changes it to. */
function switchButton(current: () => string, next: () => string) {
  return screen.getByRole("button", {
    name: m.theme_switch_label({ current: current(), next: next() }),
  });
}

test("each press moves auto → light → dark → auto, shows it at once and keeps it", () => {
  using _browser = browser({ device: "dark", stored: undefined });
  render(<App />);
  expect(document.documentElement.dataset["theme"]).toBe("dark");

  fireEvent.click(switchButton(m.theme_system, m.theme_light));
  expect(document.documentElement.dataset["theme"]).toBe("light");
  expect(localStorage.getItem("theme")).toBe("light");

  fireEvent.click(switchButton(m.theme_light, m.theme_dark));
  expect(document.documentElement.dataset["theme"]).toBe("dark");
  expect(localStorage.getItem("theme")).toBe("dark");

  fireEvent.click(switchButton(m.theme_dark, m.theme_system));
  expect(document.documentElement.dataset["theme"]).toBe("dark");
  expect(localStorage.getItem("theme")).toBe("system");
  expect(switchButton(m.theme_system, m.theme_light).getAttribute("title")).toBe(
    m.theme_switch_label({ current: m.theme_system(), next: m.theme_light() }),
  );
});

test("a pick beats the device, and auto follows it", () => {
  {
    using _browser = browser({ device: "light", stored: "dark" });
    render(<App />);
    expect(document.documentElement.dataset["theme"]).toBe("dark");
  }
  {
    using _browser = browser({ device: "dark", stored: "light" });
    render(<App />);
    expect(document.documentElement.dataset["theme"]).toBe("light");
  }
  {
    using _browser = browser({ device: "light", stored: undefined });
    render(<App />);
    expect(document.documentElement.dataset["theme"]).toBe("light");
  }
});

test("no color-scheme on <html>: the black pages keep their dark fields in the light theme", () => {
  using _browser = browser({ device: "light", stored: "light" });
  render(<App />);
  expect(document.documentElement.style.colorScheme).toBe("");
});

test("hydrating, the button matches the server's auto, then shows the visitor's pick", async () => {
  using _browser = browser({ device: "dark", stored: "light" });
  const container = document.createElement("div");
  container.innerHTML = renderToString(<App />);
  document.body.append(container);
  using _container: Disposable = {
    [Symbol.dispose]() {
      container.remove();
    },
  };
  expect(container.querySelector("button")?.dataset["themeChoice"]).toBe("system");

  using errors = vi.spyOn(console, "error");
  await act(() => {
    render(<App />, { container, hydrate: true });
  });

  expect(switchButton(m.theme_light, m.theme_dark).dataset["themeChoice"]).toBe("light");
  expect(errors).not.toHaveBeenCalled();
});
