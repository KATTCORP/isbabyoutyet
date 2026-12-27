// @vitest-environment jsdom
import { createMemoryHistory } from "@tanstack/react-router";
import { expect, test } from "vitest";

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

test("route context carries the clients, and no locale snapshot to fall behind an in-place switch", async () => {
  // A page that reads nothing from Convex, so the test never dials a backend.
  const router = await loadAt("/auth/login");

  expect(router.state.matches[0]?.context.queryClient).toBeDefined();
  // Components read the locale from `useLocale` instead.
  expect(router.state.matches[0]?.context).not.toHaveProperty("locale");
});

test("a link to a place on another page opens there at once, without gliding", async () => {
  const router = await loadAt("/auth/login");

  await router.navigate({ hash: "reset", to: "/auth/forgot-password" });

  expect(router.state.location.state.__hashScrollIntoViewOptions).toEqual({
    behavior: "instant",
    block: "start",
  });
});
