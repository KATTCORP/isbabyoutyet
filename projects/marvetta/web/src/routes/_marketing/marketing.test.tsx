// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { api } from "@marvetta/backend/convex/_generated/api";

import { m } from "@/paraglide/messages";
import { cookieName } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { localeCookieResource, renderApp } from "@/test/renderApp";
import { stubAuthServerResource } from "@/test/stubAuthServer";

function heroTitle() {
  return `${m.mk_hero_title_start()} ${m.mk_hero_title_em()}${m.mk_hero_title_end()}`;
}

function metaContent(selector: string) {
  return document.querySelector(`meta[${selector}]`)?.getAttribute("content");
}

function canonicals() {
  return [...document.querySelectorAll('link[rel="canonical"]')].map((link) =>
    link.getAttribute("href"),
  );
}

function signedOut() {
  return fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
}

describe("the home page", () => {
  test("sells Marvetta with the product itself, in the visitor's language", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/", session });

    expect(document.querySelector("h1")?.textContent).toBe(heroTitle());
    expect(document.documentElement.getAttribute("lang")).toBe("en-GB");
    await vi.waitFor(() => {
      expect(document.title).toBe(m.meta_title());
    });
    expect(canonicals()).toEqual(["https://marvetta.com"]);
    expect(metaContent('property="og:image"')).toBe("https://marvetta.com/og.png");
    expect(metaContent('name="twitter:card"')).toBe("summary_large_image");

    // Real product shots, each one image to assistive tech.
    const shots = [...document.querySelectorAll('[role="img"]')].map((shot) =>
      shot.getAttribute("aria-label"),
    );
    expect(shots).toEqual(
      expect.arrayContaining([
        m.mk_shot_studio_page({ studio: "Kraft Muay Thai" }),
        m.mk_shot_booking({ studio: "Kraft Muay Thai" }),
        m.mk_shot_full_session(),
        m.mk_shot_schedule(),
        m.mk_shot_clients(),
        m.mk_shot_demo_page({ studio: "Norrsken Studio" }),
      ]),
    );

    // Role queries over the whole page are slow (it is long), so look up links by address.
    const main = document.querySelector("main")!;
    const linkText = (href: string) => main.querySelector(`a[href="${href}"]`)?.textContent;
    expect(linkText("/invite")).toBe(m.mk_cta_invite());
    expect(linkText("/norrsken-studio")).toBe(m.mk_demo_open({ studio: "Norrsken Studio" }));
    expect(linkText("/pricing")).toBe(m.mk_pricing_teaser_link());
    expect(main.textContent).toContain(m.mk_quote_disclaimer());
    expect(main.textContent).toContain(m.mk_pricing_percent({ fee: 3 }));
  });

  test("the nav keeps coach sign-in, and the footer has every page, the company and contact", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/", session });

    const header = within(document.querySelector("header")!);
    const nav = within(header.getAllByRole("navigation", { name: m.mk_nav_label() })[0]!);
    expect(nav.getByRole("link", { name: m.mk_nav_pricing() }).getAttribute("href")).toBe(
      "/pricing",
    );
    expect(header.getAllByRole("link", { name: m.coach_sign_in() })[0]?.getAttribute("href")).toBe(
      "/auth/login",
    );
    const footer = within(document.querySelector("footer")!);
    for (const [label, href] of [
      [m.mk_nav_terms(), "/terms"],
      [m.mk_nav_privacy(), "/privacy"],
      [m.mk_nav_faq(), "/faq"],
      [m.mk_nav_about(), "/about"],
      [m.mk_nav_contact(), "/contact"],
      ["hello@marvetta.com", "mailto:hello@marvetta.com"],
    ] as const) {
      expect(footer.getByRole("link", { name: label }).getAttribute("href")).toBe(href);
    }
    expect(footer.getByText(m.mk_footer_legal({ company: "KATTCORP AB" }))).toBeTruthy();
  });

  test("switching to Swedish re-renders the page in place and remembers the choice", async () => {
    using _locale = localeCookieResource("en-GB");
    await using session = signedOut();
    await using app = await renderApp({ initialEntry: "/", session });

    const english = screen.getAllByRole("button", { name: m.locale_en_gb() })[0]!;
    expect(english.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(english);
    fireEvent.click(screen.getAllByRole("button", { name: m.locale_sv() })[0]!);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bokningssidan som ser ut som du." }),
    ).toBeTruthy();
    expect(document.documentElement.getAttribute("lang")).toBe("sv");
    expect(document.cookie).toContain(`${cookieName}=sv`);
    expect(app.router.state.location.pathname).toBe("/");
  });

  test("the phone menu closes once one of its links navigates", async () => {
    await using session = signedOut();
    await using app = await renderApp({ initialEntry: "/", session });

    const menu = screen.getByLabelText(m.mk_menu()).closest("details")!;
    menu.open = true;
    fireEvent.click(within(menu).getByRole("link", { name: m.mk_nav_features() }));

    await vi.waitFor(() => {
      expect(app.router.state.location.pathname).toBe("/features");
    });
    expect(screen.getByLabelText(m.mk_menu()).closest("details")?.open).toBe(false);
  });
});

describe("every marketing page", () => {
  test.each([
    {
      heading: m.mk_features_page_title(),
      path: "/features",
      title: `${m.mk_nav_features()} · Marvetta`,
    },
    { heading: m.mk_pricing_title(), path: "/pricing", title: `${m.mk_nav_pricing()} · Marvetta` },
    { heading: m.mk_faq_title(), path: "/faq", title: `${m.mk_nav_faq()} · Marvetta` },
    { heading: m.mk_help_title(), path: "/help", title: `${m.mk_help_title()} · Marvetta` },
    {
      heading: "Made for coaches who run the whole show",
      path: "/about",
      title: `${m.mk_nav_about()} · Marvetta`,
    },
    { heading: m.mk_contact_title(), path: "/contact", title: `${m.mk_nav_contact()} · Marvetta` },
    { heading: m.mk_invite_title(), path: "/invite", title: `${m.mk_cta_invite()} · Marvetta` },
    { heading: "Terms of service", path: "/terms", title: "Terms of service · Marvetta" },
    { heading: "Privacy policy", path: "/privacy", title: "Privacy policy · Marvetta" },
    { heading: "Creating a course", path: "/help/courses", title: "Creating a course · Marvetta" },
  ])("$path has its heading, title and one canonical URL", async (page) => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: page.path, session });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(page.heading);
    await vi.waitFor(() => {
      expect(document.title).toBe(page.title);
    });
    expect(canonicals()).toEqual([`https://marvetta.com${page.path}`]);
  });

  test("each theme in the gallery opens the demo studio wearing it", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/features", session });

    // By label, not role: the features page is long, and role queries walk all of it.
    const riso = screen.getByLabelText(m.mk_theme_try_demo_label({ theme: m.theme_riso() }));
    expect(riso.getAttribute("href")).toBe("/norrsken-studio?theme=riso&accent=coral");
    expect(document.querySelectorAll('a[href^="/norrsken-studio?theme="]')).toHaveLength(7);
  });

  test("the legal pages say they are drafts", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/terms", session });

    expect(screen.getByRole("note").textContent).toBe(m.mk_legal_draft());
    expect(screen.getByRole("navigation", { name: m.mk_doc_contents() })).toBeTruthy();
  });

  test("the FAQ opens a question in place and points to the help centre", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/faq", session });

    const question = screen.getByText("Do my clients need an account?");
    const details = question.closest("details")!;
    expect(details.open).toBe(false);
    fireEvent.click(question);
    expect(
      within(details).getByRole("link", { name: m.mk_faq_read_more() }).getAttribute("href"),
    ).toBe("/help/booking-as-a-client");
  });
});

describe("the help centre", () => {
  test("lists every category, and search narrows to matching articles through the URL", async () => {
    await using session = signedOut();
    await using app = await renderApp({ initialEntry: "/help", session });

    expect(screen.getByRole("heading", { name: m.mk_help_cat_bookings() })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(m.mk_help_search_label()), {
      target: { value: "waiting" },
    });

    expect(
      await screen.findByRole("heading", { name: m.mk_help_results({ query: "waiting" }) }),
    ).toBeTruthy();
    expect(app.router.state.location.search).toEqual({ q: "waiting" });
    expect(screen.getByRole("link", { name: /Waiting lists/ }).getAttribute("href")).toBe(
      "/help/waiting-lists",
    );

    fireEvent.submit(screen.getByRole("search"));
    expect(app.router.state.location.pathname).toBe("/help");
    fireEvent.change(screen.getByLabelText(m.mk_help_search_label()), { target: { value: "" } });
    await vi.waitFor(() => {
      expect(app.router.state.location.search).toEqual({});
    });
  });

  test("a search with no match says so", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/help?q=zebra", session });

    expect(
      screen.getByRole("heading", { name: m.mk_help_no_results({ query: "zebra" }) }),
    ).toBeTruthy();
  });

  test("an article has its contents, who it's for, and what to read next", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/help/booking-as-a-client", session });

    expect(screen.getByRole("main").querySelector("header")?.textContent).toContain(
      m.mk_help_for_clients(),
    );
    const contents = within(screen.getByRole("navigation", { name: m.mk_doc_contents() }));
    expect(contents.getByRole("link", { name: "Cancel a booking" }).getAttribute("href")).toBe(
      "#cancel",
    );
    expect(
      screen.getByRole("link", { name: /Adding bookings to your calendar/ }).getAttribute("href"),
    ).toBe("/help/add-to-calendar");
  });

  test("an article that doesn't exist says so, with a way back", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/help/no-such-article", session });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.mk_help_missing_title());
    expect(screen.getByRole("link", { name: m.mk_help_missing_back() }).getAttribute("href")).toBe(
      "/help",
    );
  });
});

describe("pricing", () => {
  test("the calculator reads the URL and writes changes back to it", async () => {
    await using session = signedOut();
    await using app = await renderApp({
      initialEntry: "/pricing?price=1200&bookings=10&founding=true",
      session,
    });

    // Founding: no Marvetta fee, Stripe's 1.5 % + 1.80 kr on each of 10 courses.
    expect(document.querySelector("output")?.textContent).toMatch(/SEK\s11,802/);
    expect(screen.getByText(m.mk_calc_marvetta_fee({ fee: 0 }))).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox"));
    await vi.waitFor(() => {
      expect(app.router.state.location.search).toEqual({
        bookings: 10,
        founding: false,
        price: 1200,
      });
    });
    expect(await screen.findByText(m.mk_calc_marvetta_fee({ fee: 3 }))).toBeTruthy();
    fireEvent.change(screen.getByLabelText(m.mk_calc_bookings()), { target: { value: "20" } });
    // 20 courses at 1 200 kr: 24 000 kr, less 3 % and Stripe's fee.
    await vi.waitFor(() => {
      expect(document.querySelector("output")?.textContent).toMatch(/SEK\s22,884/);
    });
    fireEvent.change(screen.getByLabelText(m.mk_calc_price()), { target: { value: "" } });
    await vi.waitFor(() => {
      expect(document.querySelector("output")?.textContent).toMatch(/SEK\s0/);
    });
    fireEvent.change(screen.getByLabelText(m.mk_calc_bookings()), { target: { value: "" } });
    await vi.waitFor(() => {
      expect(app.router.state.location.search).toEqual({ bookings: 0, founding: false, price: 0 });
    });
    // Enter in a field changes nothing: the numbers already live in the URL.
    fireEvent.submit(screen.getByRole("form", { name: m.mk_calc_label() }));
    expect(app.router.state.location.search).toEqual({ bookings: 0, founding: false, price: 0 });
  });

  test("junk in the URL falls back to the defaults", async () => {
    await using session = signedOut();
    await using _app = await renderApp({
      initialEntry: "/pricing?price=lots&bookings=-4",
      session,
    });

    expect(screen.getByLabelText<HTMLInputElement>(m.mk_calc_price()).value).toBe("200");
    expect(screen.getByLabelText<HTMLInputElement>(m.mk_calc_bookings()).value).toBe("0");
  });
});

describe("requesting an invite", () => {
  /** Answers the page's own waitlist post with `status`, until disposed. */
  function fetchResource(status: string) {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
      Response.json({ status }),
    );
    vi.stubGlobal("fetch", fetch);
    return Object.assign(fetch, {
      [Symbol.dispose]() {
        vi.unstubAllGlobals();
      },
    });
  }

  test("is the start list in the coach lane, posted to /invite", async () => {
    using fetch = fetchResource("joined");
    await using session = signedOut();
    await using app = await renderApp({ initialEntry: "/invite", session });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.mk_invite_title());
    expect(screen.getByRole("radio", { name: new RegExp(m.waitlist_role_coach()) })).toHaveProperty(
      "checked",
      true,
    );
    fireEvent.change(screen.getByLabelText(m.waitlist_email_label()), {
      target: { value: "sofie@example.com" },
    });
    fireEvent.change(screen.getByLabelText(m.waitlist_city_label()), {
      target: { value: "Malmö" },
    });
    fireEvent.click(screen.getByRole("button", { name: m.waitlist_submit() }));

    expect(await screen.findByText(m.waitlist_joined_title())).toBeTruthy();
    expect(app.router.state.location.pathname).toBe("/invite");
    expect(app.router.state.location.search).toEqual({ waitlist: "joined" });
    expect(fetch.mock.calls[0]?.[0]).toBe("/invite");
  });

  test("asking again says the email is already on the list", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/invite?waitlist=alreadyJoined", session });

    expect(screen.getByRole("status").textContent).toContain(m.waitlist_already_title());
  });
});

describe("the demo tour", () => {
  test("shows the demo studio, the coach's side and the booking flow", async () => {
    await using session = signedOut();
    await using _app = await renderApp({ initialEntry: "/demo", session });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.mk_demo_page_title());
    for (const step of [
      m.mk_demo_studio_title(),
      m.mk_demo_coach_title(),
      m.mk_demo_booking_title(),
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: step })).toBeTruthy();
    }
    expect(screen.getByRole("img", { name: m.mk_shot_dashboard() })).toBeTruthy();
    expect(screen.getByRole("img", { name: m.mk_shot_calendar() })).toBeTruthy();
  });

  test("on dev and previews, picking a test coach signs in and opens their studio", async () => {
    await using session = signedOut();
    session.answer(api.studios.mine, () => []);
    using server = stubAuthServerResource(() => Response.json({ convexToken: "jwt" }));
    await using app = await renderApp({ initialEntry: "/demo", session });

    fireEvent.change(screen.getByLabelText(m.demo_account_label()), {
      target: { value: "elin.andersson@example.com" },
    });

    await vi.waitFor(() => {
      expect(app.router.state.location.pathname).toBe("/studio/new");
    });
    expect(server.requests[0]?.body).toMatchObject({ email: "elin.andersson@example.com" });
  });
});
