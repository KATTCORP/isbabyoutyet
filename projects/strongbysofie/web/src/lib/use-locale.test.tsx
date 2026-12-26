// @vitest-environment jsdom
import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ByRoleOptions } from "@testing-library/react";
import {
  createBrowserHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  HeadContent,
  Outlet,
  RouterProvider,
  useRouter,
} from "@tanstack/react-router";
import { expect, test, vi } from "vitest";

import { AppFormProvider } from "@/components/app-form-provider";
import { BookLink } from "@/components/book-link";
import { BookingPageView } from "@/components/booking/booking-page-view";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { keepAddressLocale } from "@/lib/address-locale";
import { book } from "@/lib/bookings";
import type { BookingClient } from "@/lib/bookings";
import type { AppQueryClient } from "@/lib/query-client";
import { registerLocaleStrategies } from "@/lib/locale-strategy";
import { useFollowAddressLocale, useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";
import { cookieName } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { Route as BookRoute } from "@/routes/book/$slug";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";
import { stubQueryClientResource } from "@/test/stubQueryClient";

registerLocaleStrategies();

/** Starts Tuesday 19 January 2027; two days a week cost 1650 kr. */
const MAMMA = PLACEHOLDER_COURSES[0] ?? expect.unreachable("expected a placeholder course");
const MAMMA_PATH = `/book/${MAMMA.slug}`;

type Visit = {
  readonly address: string;
  /** The language the visitor chose before. */
  readonly chosen: Locale;
};

/** `bookings.start`, booking whatever it is sent. */
const start = vi.fn<BookingClient["mutation"]>();

/**
 * Opens `address` in the browser's own location, which the language is read
 * from, on a router like the site's: its root, a page that links to a
 * course, the course's real booking page, and the page a booking leads to.
 */
async function visit(input: Visit): Promise<AsyncDisposable> {
  const jsdomWindow = stubJsdomWindow();
  document.cookie = `${cookieName}=${input.chosen}; path=/`;
  window.history.replaceState(null, "", input.address);

  const queries = stubQueryClientResource(async () => MAMMA);
  const rootRoute = createRootRouteWithContext<{ queryClient: AppQueryClient }>()({
    component: function Root() {
      const locale = useLocale();
      useFollowAddressLocale();
      return (
        <AppFormProvider>
          <HeadContent />
          <div data-testid="page" lang={locale}>
            <Outlet />
          </div>
        </AppFormProvider>
      );
    },
    search: { middlewares: [keepAddressLocale] },
  });
  const home = createRoute({
    component: function Home() {
      useLocale();
      return (
        <>
          <LocaleSwitcher />
          <BookLink ariaLabel={null} className="" course={MAMMA}>
            {m.home_book_now()}
          </BookLink>
        </>
      );
    },
    getParentRoute: () => rootRoute,
    path: "/",
  });
  const course = createRoute({
    component: function Course() {
      const locale = useLocale();
      const router = useRouter();
      return (
        <BookingPageView
          course={MAMMA}
          locale={locale}
          onBook={async (args) => await book(args, { convex: { mutation: start }, router })}
          testAddresses={false}
          testData={false}
        />
      );
    },
    getParentRoute: () => rootRoute,
    path: "/book/$slug",
  });
  // The site's own: what its title says, and when it is made again.
  Object.assign(course.options, {
    head: BookRoute.options.head,
    loader: BookRoute.options.loader,
    loaderDeps: BookRoute.options.loaderDeps,
  });
  const booking = createRoute({
    component: function Booking() {
      useLocale();
      return <p>{m.booking_meta_title()}</p>;
    },
    getParentRoute: () => rootRoute,
    path: "/booking/$token",
  });
  const history = createBrowserHistory();
  const router = createRouter({
    context: { queryClient: queries.queryClient },
    history,
    routeTree: rootRoute.addChildren([home, course, booking]),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return {
    async [Symbol.asyncDispose]() {
      cleanup();
      await queries[Symbol.asyncDispose]();
      history.destroy();
      start.mockReset();
      sessionStorage.clear();
      window.history.replaceState(null, "", "/");
      document.cookie = `${cookieName}=; path=/; max-age=0`;
      jsdomWindow[Symbol.dispose]();
    },
  };
}

/** The address the browser shows. */
function address() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

/** Every link to another page of the site, as the browser would open it. */
function siteLinks() {
  return screen
    .getAllByRole<HTMLAnchorElement>("link")
    .filter((link) => link.origin === window.location.origin && link.hreflang === "")
    .filter((link) => !link.pathname.startsWith("/calendar/"))
    .map((link) => `${link.pathname}${link.search}`);
}

const toEnglish = { name: "Byt språk till English" } as const satisfies ByRoleOptions;
const toSwedish = { name: "Switch language to Svenska" } as const satisfies ByRoleOptions;

test("an address with ?lang=en is English and leads on in English, the visitor's choice left alone", async () => {
  await using _page = await visit({ address: "/?lang=en", chosen: "sv" });

  expect(screen.getByTestId("page").lang).toBe("en");
  expect(siteLinks()).toEqual([`${MAMMA_PATH}?lang=en`]);

  fireEvent.click(screen.getByRole("link", { name: "Book now" }));

  expect(await screen.findByText("Starts 19 January 2027")).toBeTruthy();
  expect(address()).toBe(`${MAMMA_PATH}?lang=en`);
  // The logo, the header's sections, the questions: all of them.
  expect(new Set(siteLinks())).toEqual(new Set(["/?lang=en"]));
  expect(document.cookie).toContain(`${cookieName}=sv`);
});

test("links from a bare address carry no language, nor one the site doesn't have", async () => {
  {
    await using _page = await visit({ address: MAMMA_PATH, chosen: "sv" });
    expect(new Set(siteLinks())).toEqual(new Set(["/"]));
  }
  await using _page = await visit({ address: `${MAMMA_PATH}?lang=de`, chosen: "sv" });
  expect(screen.getByTestId("page").lang).toBe("sv");
  expect(new Set(siteLinks())).toEqual(new Set(["/"]));
});

test("the language link switches in place: form, query and hash kept, the choice stored", async () => {
  await using _page = await visit({ address: `${MAMMA_PATH}?utm_source=mail#dagar`, chosen: "sv" });
  const input = screen.getByLabelText<HTMLInputElement>(m.book_first_name_label());
  fireEvent.change(input, { target: { value: "Anna" } });
  const entries = window.history.length;

  fireEvent.click(screen.getByRole("link", toEnglish));

  // The date and the numbers too, not only the copy around them.
  expect(await screen.findByText("Starts 19 January 2027")).toBeTruthy();
  expect(screen.getAllByText("SEK 1,650").length).toBeGreaterThan(0);
  expect(screen.queryByText(/januari/u)).toBeNull();
  expect(screen.getByTestId("page").lang).toBe("en");
  expect(document.cookie).toContain(`${cookieName}=en`);
  // The head as well, which the loader's words are in.
  await waitFor(() =>
    expect(document.title).toBe("Postnatal training, spring in Malmö · Strong by Sofie"),
  );
  // The very same field, not a new one.
  expect(screen.getByLabelText(m.book_first_name_label())).toBe(input);
  expect(input.value).toBe("Anna");
  expect(address()).toBe(`${MAMMA_PATH}?utm_source=mail&lang=en#dagar`);
  expect(window.history.length).toBe(entries);

  fireEvent.click(screen.getByRole("link", toSwedish));

  expect(await screen.findByText("Start 19 januari 2027")).toBeTruthy();
  expect(screen.queryByText("SEK 1,650")).toBeNull();
  await waitFor(() => expect(document.title).toBe("Mammaträning vår i Malmö · Strong by Sofie"));
  expect(document.cookie).toContain(`${cookieName}=sv`);
  expect(address()).toBe(`${MAMMA_PATH}?utm_source=mail&lang=sv#dagar`);
  expect(input.value).toBe("Anna");
});

test("the language link opened in a new tab changes nothing here", async () => {
  await using _page = await visit({ address: "/", chosen: "sv" });

  fireEvent.click(screen.getByRole("link", toEnglish), { ctrlKey: true });

  expect(document.cookie).toContain(`${cookieName}=sv`);
  expect(screen.getByTestId("page").lang).toBe("sv");
});

test("the page is never half in one language and half in the other", async () => {
  await using _page = await visit({ address: MAMMA_PATH, chosen: "sv" });
  const page = screen.getByTestId("page");
  const seen = new Set<string>();
  const observer = new MutationObserver(() => {
    seen.add(`${page.lang} ${/Start(?:s)? 19 \S+/.exec(page.textContent)?.[0]}`);
  });
  observer.observe(page, { attributes: true, characterData: true, childList: true, subtree: true });

  fireEvent.click(screen.getByRole("link", toEnglish));
  await screen.findByText("Starts 19 January 2027");
  observer.disconnect();

  expect([...seen].filter((state) => state !== "sv Start 19 januari")).toEqual([
    "en Starts 19 January",
  ]);
});

test("Back shows the address's language, and Forward the one switched to", async () => {
  await using _page = await visit({ address: "/?lang=en", chosen: "sv" });
  fireEvent.click(screen.getByRole("link", { name: "Book now" }));
  await screen.findByText("Starts 19 January 2027");
  fireEvent.click(screen.getByRole("link", toSwedish));
  await screen.findByText("Start 19 januari 2027");

  window.history.back();
  expect(await screen.findByText("Book now")).toBeTruthy();
  expect(screen.getByTestId("page").lang).toBe("en");

  window.history.forward();
  expect(await screen.findByText("Start 19 januari 2027")).toBeTruthy();
  expect(screen.getByTestId("page").lang).toBe("sv");
  expect(document.cookie).toContain(`${cookieName}=sv`);
});

test("a booking from an English address is made in English, and its page is English too", async () => {
  await using _page = await visit({ address: `${MAMMA_PATH}?lang=en`, chosen: "sv" });
  const booking: BookingConfirmation = {
    accessToken: "tok",
    amountSek: 960,
    course: MAMMA,
    participant: { email: "anna@example.com", name: "Anna Andersson" },
    reference: "K7QXMP",
    sessions: MAMMA.sessions.slice(1),
    sessionsPerWeek: 1,
    status: "booked",
  };
  start.mockResolvedValue({ booking, outcome: "booked" });

  fireEvent.click(screen.getByRole("checkbox", { name: /Thursdays/ }));
  for (const [label, value] of [
    [m.book_first_name_label(), "Anna"],
    [m.book_last_name_label(), "Andersson"],
    [m.book_email_label(), "anna@example.com"],
  ] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByLabelText(m.book_ready_label()));
  fireEvent.click(screen.getByLabelText(m.book_accept_terms_label()));
  fireEvent.click(screen.getByRole("button", { name: new RegExp(m.book_submit()) }));

  await waitFor(() => expect(address()).toBe("/booking/tok?lang=en"));
  expect(start.mock.calls[0]?.[1]).toMatchObject({ locale: "en" });
  expect(screen.getByTestId("page").lang).toBe("en");
  expect(document.cookie).toContain(`${cookieName}=sv`);
});
