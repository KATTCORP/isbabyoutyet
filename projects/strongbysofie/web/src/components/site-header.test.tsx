// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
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
