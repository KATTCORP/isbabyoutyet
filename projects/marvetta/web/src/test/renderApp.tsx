import { QueryClientProvider } from "@raf-query/react";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render } from "@testing-library/react";
import { ConvexProvider } from "convex/react";
import { expect, vi } from "vitest";
import { makeAsyncResource, makeResource } from "@marvetta/backend/convex/test.resource";

import { localeChoiceFromCookie } from "@/lib/locale-choice";
import { baseLocale, cookieName } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { routeTree } from "@/routeTree.gen";
import type { RouterContext } from "@/routes/__root";
import type { FakeConvexSession } from "@/test/fakeConvexSession";

/**
 * jsdom has no `matchMedia`, which `next-themes` (through the legacy
 * `addListener`) and `sonner` read for the system theme: always light here.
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
 * What React warns about when the root document renders on the client
 * instead of hydrating server HTML: the head's inline scripts (they only run
 * from the server render), and the stylesheet link (Vitest resolves
 * `app.css?url` to `""`).
 */
const DOCUMENT_SHELL_WARNINGS = [
  "Encountered a script tag",
  'An empty string ("") was passed to the %s attribute',
  "Cannot render a sync or defer <script> outside the main document",
];

/** Only the document-shell warnings are expected; any other console error fails the test. */
function isDocumentShellWarning(args: Array<unknown>) {
  const message = String(args[0]);
  return DOCUMENT_SHELL_WARNINGS.some((warning) => message.includes(warning));
}

/**
 * Renders the whole app (the generated route tree, root document included)
 * under a memory router at `initialEntry`, with `session`'s in-memory Convex
 * client and query client as route context, like `getRouter` in the browser.
 * Await it, then dispose it with `await using`.
 */
export async function renderApp(opts: { initialEntry: string; session: FakeConvexSession }) {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  // The router scrolls on navigation, which jsdom only logs as not implemented.
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("matchMedia", matchMediaStub);
  // A navigation to `#waitlist` scrolls it into view, which jsdom lacks.
  Element.prototype.scrollIntoView = vi.fn<() => void>();

  const context: RouterContext = {
    convexClient: opts.session.convexClient,
    locale: baseLocale,
    localeChoice: () => localeChoiceFromCookie(document.cookie),
    queryClient: opts.session.queryClient,
  };
  const router = createRouter({
    context,
    history: createMemoryHistory({ initialEntries: [opts.initialEntry] }),
    routeTree,
    Wrap: (props) => (
      <ConvexProvider client={opts.session.mutationClient}>
        <QueryClientProvider client={opts.session.queryClient}>
          {props.children}
        </QueryClientProvider>
      </ConvexProvider>
    ),
  });
  await router.load();
  // Render into the document itself: the root route renders `<html>` and
  // `<body>`, which React maps onto the document's own. Rendered into a div
  // inside `<body>` instead, the first Base UI portal (a dialog or menu)
  // leaves React looping over the DOM on the next event.
  const view = render(<RouterProvider router={router} />, { container: document });

  return makeAsyncResource({ router, view }, async () => {
    cleanup();
    scrollTo.mockRestore();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-gated");
    document.documentElement.removeAttribute("data-unlocked");
    const unexpected = consoleError.mock.calls.filter((args) => !isDocumentShellWarning(args));
    consoleError.mockRestore();
    expect(unexpected).toEqual([]);
  });
}

/** Picks `locale` the way the language buttons do (the Paraglide cookie), until disposed. */
export function localeCookieResource(locale: Locale) {
  document.cookie = `${cookieName}=${locale}; path=/`;
  return makeResource({}, () => {
    document.cookie = `${cookieName}=; path=/; max-age=0`;
  });
}
