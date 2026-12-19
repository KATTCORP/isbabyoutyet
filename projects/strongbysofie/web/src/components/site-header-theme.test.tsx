// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";

import { ModeToggle } from "@workspace/ui/components/mode-toggle";

import { SiteHeader } from "@/components/site-header";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

/** The same `ThemeProvider` settings as `routes/__root.tsx`. */
function Themed(props: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="system"
      disableTransitionOnChange
      enableColorScheme={false}
      enableSystem
    >
      {props.children}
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
      localStorage.clear();
      document.documentElement.removeAttribute("data-theme");
      document.documentElement.removeAttribute("style");
      vi.unstubAllGlobals();
    },
  };
}

function trigger() {
  return screen.getByRole("button", { name: m.theme_menu_label() });
}

/** Opens the menu once the last one has closed (picking a choice closes it). */
async function openMenu() {
  await waitFor(() => {
    expect(screen.queryByRole("menu")).toBeNull();
  });
  fireEvent.click(trigger());
  return screen.findByRole("menu");
}

function choice(name: () => string) {
  return screen.getByRole("menuitemradio", { name: name() });
}

test("the header's theme menu, in Sofie's words, marks the current choice and switches the page", async () => {
  using _browser = browser({ device: "dark", stored: undefined });
  using _view = await renderWithRouter(
    <Themed>
      <SiteHeader hasCourses home={false} />
    </Themed>,
  );
  expect(document.documentElement.dataset["theme"]).toBe("dark");

  await openMenu();
  expect(choice(m.theme_system).getAttribute("aria-checked")).toBe("true");
  expect(choice(m.theme_light).getAttribute("aria-checked")).toBe("false");
  expect(choice(m.theme_dark).getAttribute("aria-checked")).toBe("false");

  fireEvent.click(choice(m.theme_light));
  expect(document.documentElement.dataset["theme"]).toBe("light");
  expect(localStorage.getItem("theme")).toBe("light");

  await openMenu();
  expect(choice(m.theme_light).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(choice(m.theme_dark));
  expect(document.documentElement.dataset["theme"]).toBe("dark");
  expect(localStorage.getItem("theme")).toBe("dark");
});

test("a pick beats the device, and auto follows it", async () => {
  {
    using _browser = browser({ device: "light", stored: "dark" });
    using _view = await renderWithRouter(
      <Themed>
        <SiteHeader hasCourses home={false} />
      </Themed>,
    );
    expect(document.documentElement.dataset["theme"]).toBe("dark");
  }
  {
    using _browser = browser({ device: "dark", stored: "light" });
    using _view = await renderWithRouter(
      <Themed>
        <SiteHeader hasCourses home={false} />
      </Themed>,
    );
    expect(document.documentElement.dataset["theme"]).toBe("light");
  }
  {
    using _browser = browser({ device: "light", stored: undefined });
    using _view = await renderWithRouter(
      <Themed>
        <SiteHeader hasCourses home={false} />
      </Themed>,
    );
    expect(document.documentElement.dataset["theme"]).toBe("light");
  }
});

test("no color-scheme on <html>: the black pages keep their dark fields in the light theme", async () => {
  using _browser = browser({ device: "light", stored: "light" });
  using _view = await renderWithRouter(
    <Themed>
      <SiteHeader hasCourses home={false} />
    </Themed>,
  );
  expect(document.documentElement.style.colorScheme).toBe("");
});

test("hydrating a stored pick logs no mismatch, and the menu then marks it", async () => {
  using _browser = browser({ device: "dark", stored: "light" });
  const app = (
    <Themed>
      <ModeToggle
        labels={{
          dark: m.theme_dark(),
          light: m.theme_light(),
          system: m.theme_system(),
          toggle: m.theme_menu_label(),
        }}
      />
    </Themed>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(app);
  document.body.append(container);
  using _container: Disposable = {
    [Symbol.dispose]() {
      container.remove();
    },
  };

  using errors = vi.spyOn(console, "error");
  using _view: Disposable = {
    [Symbol.dispose]() {
      cleanup();
    },
  };
  await act(() => {
    render(app, { container, hydrate: true });
  });
  expect(errors).not.toHaveBeenCalled();

  await openMenu();
  expect(choice(m.theme_light).getAttribute("aria-checked")).toBe("true");
});
