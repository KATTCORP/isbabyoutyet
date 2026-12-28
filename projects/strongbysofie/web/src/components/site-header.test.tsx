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
  // Not locked: a lock lets go by restoring the scroll, which would undo the jump to a section.
  expect(document.documentElement.style.overflow).toBe("");
  expect(document.body.style.overflow).toBe("");
  return within(menu);
}

/** Each link's words and where it leads, in order. */
function hrefs(links: ReadonlyArray<HTMLElement>) {
  return links.map((link) => [link.textContent, link.getAttribute("href")]);
}

test("on a phone the menu button opens the top of the page, every section and 'Boka nu', as jumps on the home page", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  const menu = await openMenu();
  expect(hrefs(menu.getAllByRole("link"))).toEqual([
    [m.nav_home(), "#top"],
    ...SECTIONS.map(([label, id]) => [label, `#${id}`]),
    [m.home_book_now(), "#courses"],
  ]);
});

test("elsewhere the menu's links lead to the home page, and without courses it names none", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses={false} home={false} />);

  const menu = await openMenu();
  expect(hrefs(menu.getAllByRole("link"))).toEqual([
    [m.nav_home(), "/"],
    ...SECTIONS.filter(([, id]) => id !== "courses").map(([label, id]) => [label, `/#${id}`]),
    [m.home_book_now(), "/#contact"],
  ]);
});

function menuClosed() {
  return waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
}

/** Lets the focus the closed menu hands back (a microtask after it unmounts) land. */
function focusSettled() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

for (const home of [true, false]) {
  test(`picking a section closes the menu and leaves the focus off its button (home: ${home})`, async () => {
    using _view = await renderWithRouter(<SiteHeader hasCourses home={home} />);
    const button = () => header().getByRole("button", { name: m.nav_menu() });

    const menu = await openMenu();
    fireEvent.click(menu.getByRole("link", { name: m.nav_faq() }));
    await menuClosed();
    await focusSettled();
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).not.toBe(button());

    // Opened again, Escape gives the focus back as usual.
    await openMenu();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await menuClosed();
    await waitFor(() => {
      expect(document.activeElement).toBe(button());
    });
  });
}

test("a press outside the menu closes it", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  await openMenu();
  const backdrop = document.querySelector<HTMLElement>('[data-slot="sheet-overlay"]');
  expect(backdrop).not.toBeNull();
  if (backdrop === null) {
    return;
  }
  fireEvent.pointerDown(backdrop);
  fireEvent.mouseDown(backdrop);
  fireEvent.pointerUp(backdrop);
  fireEvent.mouseUp(backdrop);
  fireEvent.click(backdrop);
  await menuClosed();
});

test("Escape and the close button close the menu, and the focus goes back to its button", async () => {
  using _view = await renderWithRouter(<SiteHeader hasCourses home />);

  await openMenu();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await menuClosed();
  await waitFor(() => {
    expect(document.activeElement).toBe(header().getByRole("button", { name: m.nav_menu() }));
  });

  const menu = await openMenu();
  fireEvent.click(menu.getByRole("button", { name: m.nav_menu_close() }));
  await menuClosed();
});
