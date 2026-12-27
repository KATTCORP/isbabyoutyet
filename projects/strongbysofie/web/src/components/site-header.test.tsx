// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { SiteHeader } from "@/components/site-header";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function header() {
  return within(screen.getByRole("banner"));
}

function hrefOf(name: string) {
  return header().getByRole("link", { name }).getAttribute("href");
}

const SECTIONS = [
  [m.nav_courses(), "courses"],
  [m.nav_training(), "training"],
  [m.nav_about(), "about"],
  [m.nav_faq(), "faq"],
  [m.nav_contact(), "contact"],
] as const;

test("on any other page the header is home's docked one: the logo and every section lead to the home page", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home={false} />);

  expect(hrefOf(m.book_home_label())).toBe("/");
  expect(header().getByRole("img", { name: m.app_name() })).toBeTruthy();
  for (const [label, id] of SECTIONS) {
    expect(hrefOf(label)).toBe(`/#${id}`);
  }
  expect(hrefOf(m.home_book_now())).toBe("/#courses");
});

test("on the home page the sections are jumps on the page, and its logo is a copy that is never read out", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  for (const [label, id] of SECTIONS) {
    expect(hrefOf(label)).toBe(`#${id}`);
  }
  expect(hrefOf(m.home_book_now())).toBe("#courses");
  expect(header().queryByRole("img", { name: m.app_name() })).toBeNull();
  expect(header().queryByRole("link", { name: m.book_home_label() })).toBeNull();
});

test("a home page without courses names no courses and books by getting in touch", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses={false} home />);

  expect(header().queryByRole("link", { name: m.nav_courses() })).toBeNull();
  expect(hrefOf(m.home_book_now())).toBe("#contact");
});

/** Opens the menu with its button, which then says it is open, and returns the sheet. */
async function openMenu() {
  const button = header().getByRole("button", { name: m.nav_menu() });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(button);
  const menu = await screen.findByRole("dialog", { name: m.nav_menu() });
  expect(button.getAttribute("aria-expanded")).toBe("true");
  return within(menu);
}

/** Each link's words and where it leads, in order. */
function hrefs(links: ReadonlyArray<HTMLElement>) {
  return links.map((link) => [link.textContent, link.getAttribute("href")]);
}

test("on a phone the menu button opens every section and 'Boka nu', as jumps on the home page", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  const menu = await openMenu();
  expect(hrefs(menu.getAllByRole("link"))).toEqual([
    ...SECTIONS.map(([label, id]) => [label, `#${id}`]),
    [m.home_book_now(), "#courses"],
  ]);
});

test("elsewhere the menu's links lead to the home page, and without courses it names none", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses={false} home={false} />);

  const menu = await openMenu();
  expect(hrefs(menu.getAllByRole("link"))).toEqual([
    ...SECTIONS.filter(([, id]) => id !== "courses").map(([label, id]) => [label, `/#${id}`]),
    [m.home_book_now(), "/#contact"],
  ]);
});

test("picking a section closes the menu", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  const menu = await openMenu();
  fireEvent.click(menu.getByRole("link", { name: m.nav_faq() }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(header().getByRole("button", { name: m.nav_menu() }).getAttribute("aria-expanded")).toBe(
    "false",
  );
});

test("Escape and the close button close the menu, and the focus goes back to its button", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  await openMenu();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  await waitFor(() => {
    expect(document.activeElement).toBe(header().getByRole("button", { name: m.nav_menu() }));
  });

  const menu = await openMenu();
  fireEvent.click(menu.getByRole("button", { name: m.nav_menu_close() }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
