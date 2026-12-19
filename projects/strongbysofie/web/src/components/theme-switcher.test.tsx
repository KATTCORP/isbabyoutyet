// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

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

function radio(name: string) {
  return screen.getByRole<HTMLInputElement>("radio", { name });
}

test("picking dark or light shows it at once and keeps it in the cookie; auto forgets it", () => {
  using _view = renderSwitcher();
  expect(radio(m.theme_system()).checked).toBe(true);

  fireEvent.click(radio(m.theme_dark()));
  expect(document.documentElement.dataset["theme"]).toBe("dark");
  expect(document.cookie).toContain("theme=dark");
  expect(radio(m.theme_dark()).checked).toBe(true);

  fireEvent.click(radio(m.theme_light()));
  expect(document.documentElement.dataset["theme"]).toBe("light");
  expect(document.cookie).toContain("theme=light");

  fireEvent.click(radio(m.theme_system()));
  expect(document.documentElement.dataset["theme"]).toBeUndefined();
  expect(document.cookie).not.toContain("theme=");
  expect(radio(m.theme_system()).checked).toBe(true);
});

test("a pick from an earlier visit is the one the switcher shows", () => {
  using _cookie = cookie("theme=dark");
  runThemeScript();
  using _view = renderSwitcher();

  expect(radio(m.theme_dark()).checked).toBe(true);
  expect(screen.getByRole("group", { name: m.theme_label() })).toBeTruthy();
});
