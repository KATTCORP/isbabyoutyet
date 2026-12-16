// @vitest-environment jsdom
import { createMemoryHistory } from "@tanstack/react-router";
import { ConvexReactClient } from "convex/react";
import { expect, test, vi } from "vitest";
import { makeResource } from "@marvetta/backend/convex/test.resource";

import { getLocale } from "./paraglide/runtime";
import { getRouter } from "./router";

/** Records what the router hands Convex's `setAuth`, without opening a socket. */
function setAuthSpyResource() {
  const setAuth = vi.spyOn(ConvexReactClient.prototype, "setAuth").mockImplementation(() => {});
  return makeResource({ setAuth }, () => {
    setAuth.mockRestore();
  });
}

test("the router loads / and carries the page's locale in route context", async () => {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();

  expect(router.state.location.pathname).toBe("/");
  expect(router.state.matches.map((match) => match.routeId)).toEqual([
    "__root__",
    "/_marketing",
    "/_marketing/",
  ]);
  expect(router.state.matches[0]?.context).toMatchObject({ locale: getLocale() });
});

test("without a Convex URL the app refuses to start", () => {
  vi.stubEnv("VITE_CONVEX_URL", "");
  using _env = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  expect(() => getRouter()).toThrow("VITE_CONVEX_URL is not set");
});

test("a server render without a session cookie starts the browser anonymous at once", async () => {
  using spy = setAuthSpyResource();
  const router = getRouter();

  router.options.hydrate?.({ authToken: null, sessionCookie: false });

  const fetchToken = spy.setAuth.mock.lastCall?.[0];
  expect(await fetchToken?.({ forceRefreshToken: true })).toBeNull();
});

test("a server render's token authenticates the browser without a round trip", async () => {
  using spy = setAuthSpyResource();
  const router = getRouter();

  router.options.hydrate?.({ authToken: "cookie-jwt", sessionCookie: true });

  const fetchToken = spy.setAuth.mock.lastCall?.[0];
  expect(await fetchToken?.({ forceRefreshToken: false })).toBe("cookie-jwt");
});
