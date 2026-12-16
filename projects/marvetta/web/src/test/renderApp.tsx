import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render } from "@testing-library/react";
import { expect, vi } from "vitest";

import { baseLocale, cookieName } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { routeTree } from "@/routeTree.gen";

/**
 * jsdom has no `matchMedia`, which `next-themes` (through the legacy
 * `addListener`) reads for the system theme: always light here.
 */
class MediaQueryListStub {
  matches = false;
  media: string;
  onchange = null;

  constructor(query: string) {
    this.media = query;
  }

  addEventListener() {}

  addListener() {}

  dispatchEvent() {
    return false;
  }

  removeEventListener() {}

  removeListener() {}
}

function matchMediaStub(query: string) {
  return new MediaQueryListStub(query);
}

/**
 * What React warns about when the root document renders on the client into
 * RTL's `<div>` instead of hydrating server HTML: `<html>` inside a `<div>`,
 * the head's inline scripts (they only run from the server render), and the
 * stylesheet link (Vitest resolves `app.css?url` to `""`).
 */
const DOCUMENT_SHELL_WARNINGS = [
  "cannot be a child of",
  "Encountered a script tag",
  'An empty string ("") was passed to the %s attribute',
];

/** Only the document-shell warnings are expected; any other console error fails the test. */
function isDocumentShellWarning(args: Array<unknown>) {
  const message = String(args[0]);
  return DOCUMENT_SHELL_WARNINGS.some((warning) => message.includes(warning));
}

type RenderedApp = AsyncDisposable & {
  router: ReturnType<typeof createRouter<typeof routeTree>>;
};

/**
 * Renders the whole app (the generated route tree, root document included)
 * under a memory router at `initialEntry`, like `getRouter` in the browser.
 * Await it, then dispose it with `await using`.
 */
export async function renderApp(initialEntry: string): Promise<RenderedApp> {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  // The router scrolls on navigation, which jsdom only logs as not implemented.
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("matchMedia", matchMediaStub);
  // A navigation to `#waitlist` scrolls it into view, which jsdom lacks.
  const scrollIntoView = vi.fn<() => void>();
  Element.prototype.scrollIntoView = scrollIntoView;

  const router = createRouter({
    context: { locale: baseLocale },
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    routeTree,
  });
  await router.load();
  render(<RouterProvider router={router} />);

  return {
    router,
    async [Symbol.asyncDispose]() {
      cleanup();
      scrollTo.mockRestore();
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
      vi.unstubAllGlobals();
      document.documentElement.removeAttribute("data-gated");
      document.documentElement.removeAttribute("data-unlocked");
      const unexpected = consoleError.mock.calls.filter((args) => !isDocumentShellWarning(args));
      consoleError.mockRestore();
      expect(unexpected.map((args) => String(args[0]).slice(0, 300))).toEqual([]);
    },
  };
}

/** Picks `locale` the way the language buttons do (the Paraglide cookie), until disposed. */
export function localeCookieResource(locale: Locale): Disposable {
  document.cookie = `${cookieName}=${locale}; path=/`;
  return {
    [Symbol.dispose]() {
      document.cookie = `${cookieName}=; path=/; max-age=0`;
    },
  };
}
