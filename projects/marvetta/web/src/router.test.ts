// @vitest-environment jsdom
import { createMemoryHistory } from "@tanstack/react-router";
import { expect, test } from "vitest";

import type { BrandCookieStore } from "@/lib/brand-choice";
import type { BrandKey } from "@/lib/brands";
import { getLocale } from "./paraglide/runtime";
import { getRouter } from "./router";

/** An in-memory brand cookie; tests run without the Start compiler or a request. */
function memoryBrandCookie(initial: BrandKey | undefined) {
  let saved = initial;
  const store: BrandCookieStore = {
    read: () => saved,
    write: (brand) => {
      saved = brand;
    },
  };
  return store;
}

/** The app's router at `url`, loaded, with `brandCookies` as its cookie jar. */
async function loadRouter(url: string, brandCookies: BrandCookieStore) {
  const router = getRouter();
  router.update({
    context: { ...router.options.context, brandCookies },
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  return router;
}

test("the router loads / and carries the page's locale in route context", async () => {
  const router = await loadRouter("/", memoryBrandCookie(undefined));

  expect(router.state.location.pathname).toBe("/");
  expect(router.state.matches.map((match) => match.routeId)).toEqual(["__root__", "/"]);
  expect(router.state.matches[0]?.context).toMatchObject({ brand: "plum", locale: getLocale() });
});

test("?brand= picks the brand, and the cookie remembers it without the parameter", async () => {
  const brandCookies = memoryBrandCookie("studio");

  const picked = await loadRouter("/?brand=signal", brandCookies);
  expect(picked.state.matches[1]?.context).toMatchObject({ brand: "signal" });

  const reloaded = await loadRouter("/", brandCookies);
  expect(reloaded.state.matches[1]?.context).toMatchObject({ brand: "signal" });
});
