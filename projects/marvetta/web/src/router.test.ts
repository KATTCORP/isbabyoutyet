// @vitest-environment jsdom
import { createMemoryHistory } from "@tanstack/react-router";
import { expect, test } from "vitest";

import { getLocale } from "./paraglide/runtime";
import { getRouter } from "./router";

test("the router loads / and carries the page's locale in route context", async () => {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();

  expect(router.state.location.pathname).toBe("/");
  expect(router.state.matches.map((match) => match.routeId)).toEqual(["__root__", "/"]);
  expect(router.state.matches[0]?.context).toMatchObject({ locale: getLocale() });
});
