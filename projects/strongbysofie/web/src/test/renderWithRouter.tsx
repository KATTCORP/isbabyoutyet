import { cleanup, render } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import type { ReactElement } from "react";

import { AppFormProvider } from "@/components/app-form-provider";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/**
 * Renders `ui` as the only route of a real TanStack memory router, so `Link`
 * builds its `href` without stubbing the router, inside the app's
 * `AppFormProvider` as the root route renders it. Await it (the router
 * resolves its first match asynchronously), then dispose it with `using`,
 * which also empties `sessionStorage` (form drafts).
 */
export async function renderWithRouter(ui: ReactElement) {
  // The router scrolls on load, which jsdom only logs as not implemented.
  const jsdomWindow = stubJsdomWindow();
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({ component: () => <AppFormProvider>{ui}</AppFormProvider> }),
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return Object.assign(view, {
    router,
    [Symbol.dispose]() {
      cleanup();
      jsdomWindow[Symbol.dispose]();
      // Forms that keep a draft wrote it here.
      sessionStorage.clear();
    },
  });
}
