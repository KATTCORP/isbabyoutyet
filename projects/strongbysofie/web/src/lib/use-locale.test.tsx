// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { CourseBrief } from "@/components/booking/course-brief";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { useLocale } from "@/lib/use-locale";
import { cookieName } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { renderWithRouter } from "@/test/renderWithRouter";

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`expected the placeholder course ${slug}`);
  }
  return course;
}

/** Starts Tuesday 19 January 2027; two days a week cost 1650 kr. */
const MAMMA = placeholder("mammatraning-var-2027");

/** Starts the page in `locale`, as a visitor who chose it; disposing forgets the choice. */
function chosenLocale(locale: Locale): Disposable {
  document.cookie = `${cookieName}=${locale}; path=/`;
  return {
    [Symbol.dispose]() {
      document.cookie = `${cookieName}=; path=/; max-age=0`;
    },
  };
}

/** What a route does: the locale from `useLocale`, passed down to the view that formats with it. */
function BookingPage() {
  const locale = useLocale();
  return (
    <>
      <LocaleSwitcher />
      <CourseBrief course={MAMMA} locale={locale} />
    </>
  );
}

// Intl groups Swedish thousands with a no-break space.
const SWEDISH_SPACE = /[\s  ]/u.source;

test("the header's language button switches formatted dates and prices with the copy, without a reload", async () => {
  using _locale = chosenLocale("sv");
  using _view = await renderWithRouter(<BookingPage />);

  expect(screen.getByText("Start 19 januari 2027")).toBeTruthy();
  expect(screen.getAllByText(new RegExp(`^1${SWEDISH_SPACE}650 kr$`, "u")).length).toBeGreaterThan(
    0,
  );

  fireEvent.click(screen.getByRole("button", { name: "Byt språk till English" }));

  // Before, the copy switched ("Starts", "SEK") but the date and the number
  // kept the old language: "Starts 19 januari 2027", "SEK 1 650".
  expect(await screen.findByText("Starts 19 January 2027")).toBeTruthy();
  expect(screen.getAllByText("SEK 1,650").length).toBeGreaterThan(0);
  expect(screen.queryByText(/januari/u)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Switch language to Svenska" }));

  expect(await screen.findByText("Start 19 januari 2027")).toBeTruthy();
  expect(screen.queryByText("SEK 1,650")).toBeNull();
});
