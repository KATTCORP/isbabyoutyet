// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";

import { ThemeSwitcher } from "@/components/theme-switcher";
import { THEME_SCRIPT, setThemeChoice } from "@/lib/use-theme";
import { m } from "@/paraglide/messages";

/** The cookie as a browser holds it: set now, gone (with the page's theme) on dispose. */
function cookie(value: string): Disposable {
  document.cookie = `${value}; path=/`;
  return {
    [Symbol.dispose]() {
      document.cookie = `${value.split("=")[0]}=; path=/; max-age=0`;
      delete document.documentElement.dataset["theme"];
    },
  };
}

/** What the browser does with `THEME_SCRIPT` in `<head>`: runs it before the page paints. */
function runThemeScript() {
  const script = document.createElement("script");
  script.textContent = THEME_SCRIPT;
  document.head.append(script);
  script.remove();
  return document.documentElement.dataset["theme"];
}

test("the head script puts a picked light or dark onto <html> before the page paints", () => {
  {
    using _cookie = cookie("theme=dark");
    expect(runThemeScript()).toBe("dark");
  }
  {
    using _cookie = cookie("theme=light");
    expect(runThemeScript()).toBe("light");
  }
});

test("the head script writes the pick again, so Safari's 7-day cap on script cookies counts from the last visit", () => {
  using _cookie = cookie("theme=dark");
  using written = vi.spyOn(document, "cookie", "set");
  runThemeScript();
  expect(written).toHaveBeenCalledWith("theme=dark; Path=/; Max-Age=31536000; SameSite=Lax");
});

test("without a pick the head script leaves the page to the device's setting", () => {
  expect(runThemeScript()).toBeUndefined();
  {
    using _cookie = cookie("theme=sepia");
    expect(runThemeScript()).toBeUndefined();
  }
  {
    using _cookie = cookie("dark-theme=dark");
    expect(runThemeScript()).toBeUndefined();
  }
});

function renderSwitcher() {
  const view = render(<ThemeSwitcher />);
  return Object.assign(view, {
    [Symbol.dispose]() {
      cleanup();
      setThemeChoice("system");
    },
  });
}

/** The button, named for what the page shows now and what a press changes it to. */
function switchButton(current: () => string, next: () => string) {
  return screen.getByRole("button", {
    name: m.theme_switch_label({ current: current(), next: next() }),
  });
}

test("each press moves auto → light → dark → auto, shows it at once and keeps it in the cookie", () => {
  using _view = renderSwitcher();

  fireEvent.click(switchButton(m.theme_system, m.theme_light));
  expect(document.documentElement.dataset["theme"]).toBe("light");
  expect(document.cookie).toContain("theme=light");

  fireEvent.click(switchButton(m.theme_light, m.theme_dark));
  expect(document.documentElement.dataset["theme"]).toBe("dark");
  expect(document.cookie).toContain("theme=dark");

  fireEvent.click(switchButton(m.theme_dark, m.theme_system));
  expect(document.documentElement.dataset["theme"]).toBeUndefined();
  expect(document.cookie).not.toContain("theme=");
  expect(switchButton(m.theme_system, m.theme_light).getAttribute("title")).toBe(
    m.theme_switch_label({ current: m.theme_system(), next: m.theme_light() }),
  );
});

test("a pick from an earlier visit is the one the button shows", () => {
  using _cookie = cookie("theme=dark");
  runThemeScript();
  using _view = renderSwitcher();

  expect(switchButton(m.theme_dark, m.theme_system).dataset["themeChoice"]).toBe("dark");
});

test("when React has dropped the attribute from <html>, the cookie's pick is shown and put back", () => {
  using _cookie = cookie("theme=dark");
  using _view = renderSwitcher();

  expect(switchButton(m.theme_dark, m.theme_system)).toBeTruthy();
  expect(document.documentElement.dataset["theme"]).toBe("dark");
});

test("hydrating, the button matches the server's auto, then shows the visitor's pick", async () => {
  using _cookie = cookie("theme=light");
  const serverHtml = renderToString(<ThemeSwitcher />);
  const container = document.createElement("div");
  container.innerHTML = serverHtml;
  document.body.append(container);
  expect(container.querySelector("button")?.dataset["themeChoice"]).toBe("system");

  runThemeScript();
  using errors = vi.spyOn(console, "error");
  using _view: Disposable = {
    [Symbol.dispose]() {
      cleanup();
      container.remove();
      setThemeChoice("system");
    },
  };
  await act(() => {
    render(<ThemeSwitcher />, { container, hydrate: true });
  });

  expect(switchButton(m.theme_light, m.theme_dark).dataset["themeChoice"]).toBe("light");
  expect(errors).not.toHaveBeenCalled();
});
