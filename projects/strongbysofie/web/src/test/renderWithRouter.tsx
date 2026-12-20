import { cleanup, render } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
  useRouterState,
} from "@tanstack/react-router";
import { clearFormDrafts } from "@workspace/ui-patterns/form";
import type { ReactElement } from "react";

import { AppFormProvider } from "@/components/app-form-provider";
import { browserFormDrafts } from "@/test/formDrafts";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/**
 * Renders `ui` as the only route of a real TanStack memory router, so `Link`
 * builds its `href` without stubbing the router, inside the app's
 * `AppFormProvider` as the root route renders it. Await it (the router
 * resolves its first match asynchronously), then dispose it with `using`,
 * which also removes form drafts.
 */
const ELSEWHERE = "/elsewhere";

export async function renderWithRouter(ui: ReactElement) {
  // The router scrolls on load, which jsdom only logs as not implemented.
  const jsdomWindow = stubJsdomWindow();
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({
      component: function TestRoot() {
        // `/elsewhere` is an empty page to leave for: the form unmounts there.
        const away = useRouterState({ select: (state) => state.location.pathname === ELSEWHERE });
        return <AppFormProvider drafts={browserFormDrafts}>{away ? null : ui}</AppFormProvider>;
      },
    }),
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return Object.assign(view, {
    /** Navigates to a page without `ui`, resolving once it rendered (as a form's handler would). */
    leave: () => router.navigate({ href: ELSEWHERE }),
    router,
    [Symbol.dispose]() {
      cleanup();
      jsdomWindow[Symbol.dispose]();
      // Forms that keep a draft wrote it here (a cookie, or this tab when too big).
      clearFormDrafts();
    },
  });
}
