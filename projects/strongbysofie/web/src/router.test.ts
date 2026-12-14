// @vitest-environment jsdom
import { createMemoryHistory } from "@tanstack/react-router";
import { expect, test } from "vitest";

import { getLocale } from "./paraglide/runtime";
import { getRouter } from "./router";

/** The app's router, loaded at `entry` as a browser would on a navigation. */
async function loadAt(entry: string) {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  return router;
}

test("route context carries the locale the page renders in", async () => {
  const router = await loadAt("/");

  expect(router.state.matches[0]?.context).toMatchObject({ locale: getLocale() });
});
