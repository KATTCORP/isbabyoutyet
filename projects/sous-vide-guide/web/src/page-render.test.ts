import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";

import { getRouter } from "./router";

/** The page as the server renders it. */
async function render(entry: string) {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  return renderToString(createElement(RouterProvider, { router }));
}

test("the server renders the guide in Swedish by default, in the unit the URL asks for", async () => {
  const celsius = await render("/");
  const fahrenheit = await render("/?unit=f");

  expect(celsius).toContain('<html lang="sv"');
  expect(celsius).toMatch(/\d\s?°C/);
  expect(celsius).not.toMatch(/\d\s?°F/);
  expect(fahrenheit).toMatch(/\d\s?°F/);
  expect(fahrenheit).not.toMatch(/\d\s?°C/);
});

test("a search in the URL is applied on the server", async () => {
  const all = await render("/");
  const found = await render("/?q=lax");

  expect(all).toContain("Fläskfilé");
  expect(found).toContain("Lax");
  expect(found).not.toContain("Fläskfilé");
});

test("an unknown address renders the not-found page, without the guide", async () => {
  const page = await render("/nope");

  expect(page).toContain("Sous vide-guiden</h1>");
  expect(page).not.toContain("Fläskfilé");
});
