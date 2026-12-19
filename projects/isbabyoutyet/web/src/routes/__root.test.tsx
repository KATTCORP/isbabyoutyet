import { act } from "@testing-library/react";
import type { ReactElement } from "react";
import { expect, test, vi } from "vitest";
import { makeResource } from "@isbabyoutyet/backend/convex/test.resource";
import { LocaleProvider } from "@/lib/i18n";
import {
  NAVIGATION_PROGRESS_DELAY_MS,
  NavigationProgressBar,
  NotFoundComponent,
  documentLocale,
  RootDocument,
  RootErrorComponent,
} from "@/routes/__root";
import { renderResource } from "@/test/renderResource";
import { renderWithTestRouter } from "@/test/renderWithTestRouter";

/**
 * RTL mounts into a `<div>`, so React warns that `<html>` cannot be a child of
 * it, and that the `<script>` tags TanStack Router's `<Scripts>` renders
 * before hydration never run (the app hydrates the server's `document`
 * instead, where they already did). Swallow only those warnings; any other
 * console error still fails the test.
 */
async function renderRootDocument() {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const view = await renderWithTestRouter(
    <RootDocument locale="en-GB">
      <div>shell</div>
    </RootDocument>,
  );
  return makeResource(view, () => {
    const unexpected = consoleError.mock.calls.filter(
      (args) =>
        !args.some(
          (arg) =>
            String(arg).includes("cannot be a child of") ||
            String(arg).includes("Encountered a script tag while rendering React component"),
        ),
    );
    consoleError.mockRestore();
    expect(unexpected).toEqual([]);
  });
}

function renderProgress(ui: ReactElement) {
  return renderResource(<LocaleProvider locale="en-GB">{ui}</LocaleProvider>);
}

test("the document is in the visitor's language off baby pages and the dashboard", () => {
  expect(documentLocale({ baby: undefined, profile: undefined, visitor: "en-US" })).toBe("en-US");
});

test("the dashboard is in the signed-in profile's language", () => {
  expect(documentLocale({ baby: undefined, profile: "sv", visitor: "en-GB" })).toBe("sv");
});

test("a baby page is in the baby's language, whoever is looking", () => {
  expect(documentLocale({ baby: "sv", profile: undefined, visitor: "en-GB" })).toBe("sv");
  expect(documentLocale({ baby: "sv", profile: "es", visitor: "en-GB" })).toBe("sv");
});

test("the root document shell sets the html lang attribute", async () => {
  await using _view = await renderRootDocument();

  // React 19 hoists the <html> element onto the real document.
  expect(document.documentElement.getAttribute("lang")).toBe("en-GB");
});

test("the theme script is inside <body>, so React can order it and it runs before paint", async () => {
  await using _view = await renderRootDocument();

  const themeScript = [...document.scripts].find((script) =>
    script.textContent.includes("prefers-color-scheme"),
  );
  expect(themeScript).toBeDefined();
  expect(document.body.contains(themeScript ?? null)).toBe(true);
});

test("TanStack Devtools are omitted outside local dev and preview", async () => {
  vi.stubEnv("DEV", false);
  await using _env = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  await using _view = await renderRootDocument();

  expect(document.querySelector("[data-slot=tanstack-devtools]")).toBeNull();
});

test("TanStack Devtools stay on preview builds", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_HAS_DEMO_LOGIN", "true");
  await using _env = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  await using _view = await renderRootDocument();

  expect(document.querySelector("[data-slot=tanstack-devtools]")).not.toBeNull();
});

test("the error page offers reload and go-home recovery, with details in dev", async () => {
  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <RootErrorComponent error={new Error("boom")} />
    </LocaleProvider>,
  );

  expect(view.getByText("Something went wrong")).toBeTruthy();
  expect(view.getByText("Go Home")).toBeTruthy();
  expect(view.getByText("boom")).toBeTruthy();

  // Recovery: the reload button triggers a full page reload (jsdom no-ops it).
  view.getByText("Reload page").click();
});

test("the error page hides technical details outside dev", async () => {
  vi.stubEnv("DEV", false);
  await using _env = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <RootErrorComponent error={new Error("boom")} />
    </LocaleProvider>,
  );

  expect(view.getByText("Something went wrong")).toBeTruthy();
  expect(view.queryByText("boom")).toBeNull();
});

test("the not-found page offers a way back home", async () => {
  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <NotFoundComponent />
    </LocaleProvider>,
  );

  expect(view.getByText("404")).toBeTruthy();
  expect(view.getByText("Go Home")).toBeTruthy();
});

test("no progress bar renders while the router is idle", async () => {
  await using view = renderProgress(<NavigationProgressBar isNavigating={false} />);

  expect(view.queryByRole("progressbar")).toBeNull();
});

test("an indeterminate progress bar renders once loading outlasts the delay", async () => {
  vi.useFakeTimers();
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  await using view = renderProgress(<NavigationProgressBar isNavigating={true} />);

  // The router flips isLoading true on every navigation, cached ones
  // included — nothing may render before the delay elapses.
  expect(view.queryByRole("progressbar")).toBeNull();

  act(() => {
    vi.advanceTimersByTime(NAVIGATION_PROGRESS_DELAY_MS);
  });

  const progressbar = view.getByRole("progressbar", { name: "Loading" });
  expect(progressbar.dataset.indeterminate).toBeDefined();
  expect(progressbar.className).toContain("animate-progress-indeterminate");
});

test("fast navigations never flash the progress bar", async () => {
  vi.useFakeTimers();
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  await using view = renderProgress(<NavigationProgressBar isNavigating={true} />);

  // Navigation finishes before the delay elapses (instant, cache-served nav).
  act(() => {
    vi.advanceTimersByTime(NAVIGATION_PROGRESS_DELAY_MS - 1);
  });
  view.rerender(
    <LocaleProvider locale="en-GB">
      <NavigationProgressBar isNavigating={false} />
    </LocaleProvider>,
  );

  act(() => {
    vi.advanceTimersByTime(NAVIGATION_PROGRESS_DELAY_MS * 5);
  });
  expect(view.queryByRole("progressbar")).toBeNull();
});

test("the progress bar hides as soon as loading resolves", async () => {
  vi.useFakeTimers();
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  await using view = renderProgress(<NavigationProgressBar isNavigating={true} />);

  act(() => {
    vi.advanceTimersByTime(NAVIGATION_PROGRESS_DELAY_MS);
  });
  expect(view.getByRole("progressbar", { name: "Loading" })).toBeTruthy();

  view.rerender(
    <LocaleProvider locale="en-GB">
      <NavigationProgressBar isNavigating={false} />
    </LocaleProvider>,
  );
  act(() => {
    vi.advanceTimersByTime(0);
  });

  expect(view.queryByRole("progressbar")).toBeNull();
});
