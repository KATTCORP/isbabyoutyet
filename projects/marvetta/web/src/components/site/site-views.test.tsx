// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import type { BookingView } from "@marvetta/backend/convex/booking";
import { toPublicStudio } from "@marvetta/backend/convex/publicDto";
import type { LocalizedText } from "@marvetta/backend/convex/validators";
import { THEME_KEYS } from "@marvetta/backend/src/studioOptions";
import { expect, test, vi } from "vitest";

import { BookingLinkView } from "@/components/site/booking-view";
import { StudioHomeView } from "@/components/site/home-view";
import { StudioHero } from "@/components/site/site-hero";
import { SessionCard } from "@/components/site/site-ui";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import {
  bookingViewFixture,
  publicSessionFixture,
  publicWorld,
  studioPageFixture,
  TOKEN,
} from "@/test/publicFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";
import { fakeId, OFFERINGS, SESSIONS, studioDoc } from "@/test/studioFixtures";

const en = { locale: "en-GB" } as const satisfies { locale: Locale };

test.each(THEME_KEYS)(
  "the %s hero says the name, where, what's next and how to book",
  async (theme) => {
    const page = studioPageFixture(publicWorld({ studio: studioDoc({ theme }) }));
    const next = publicSessionFixture({ title: OFFERINGS.women.title });
    using _view = await renderWithRouter(
      <StudioHero
        locale="en-GB"
        next={next}
        offerings={page.offerings}
        studio={page.studio}
        today="2026-12-15"
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Kraft Muay Thai" })).toBeTruthy();
    expect(screen.getAllByText(/Stockholm/).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Women's training/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: m.site_book_cta({}, en) })).toBeTruthy();
  },
);

test.each(THEME_KEYS)("the %s hero without a city, tagline or next session", async (theme) => {
  const blank: LocalizedText = { en: "", sv: "" };
  const studio = toPublicStudio(studioDoc({ about: blank, location: null, tagline: blank, theme }));
  using _view = await renderWithRouter(
    <StudioHero locale="sv" next={null} offerings={[]} studio={studio} today="2026-12-15" />,
  );

  expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByText(m.site_hero_next({}, en))).toBeNull();
});

test("a home page with little written yet leaves the empty sections out", async () => {
  const studio = toPublicStudio(
    studioDoc({
      contact: { email: null, instagram: null, phone: null },
      location: null,
      theme: "riso",
    }),
  );
  using _view = await renderWithRouter(
    <StudioHomeView
      locale="en-GB"
      offerings={[]}
      page={{ bio: { en: "", sv: "" }, faq: [], highlights: [], testimonials: [] }}
      studio={studio}
      today="2026-12-15"
      upcoming={[]}
      viewerTimeZone={null}
    />,
  );

  expect(screen.getByText(m.site_next_empty({}, en))).toBeTruthy();
  expect(screen.queryByRole("region", { name: m.site_offerings_title({}, en) })).toBeNull();
  expect(screen.queryByRole("region", { name: m.site_visit_title({}, en) })).toBeNull();
  // Editorial sets the studio's story in the hero, so "about" keeps only the bio.
  expect(screen.getByRole("region", { name: /About Kraft/ })).toBeTruthy();
});

test("a phone number is a link, and the map opens the address", async () => {
  const studio = toPublicStudio(
    studioDoc({ contact: { email: null, instagram: null, phone: "08-123 45 67" } }),
  );
  using _view = await renderWithRouter(
    <StudioHomeView
      locale="en-GB"
      offerings={[]}
      page={{ bio: { en: "", sv: "" }, faq: [], highlights: [], testimonials: [] }}
      studio={studio}
      today="2026-12-15"
      upcoming={[]}
      viewerTimeZone={null}
    />,
  );

  expect(screen.getByRole("link", { name: "08-123 45 67" }).getAttribute("href")).toBe(
    "tel:08-1234567",
  );
  expect(screen.getByRole("link", { name: /Open in Maps/ }).getAttribute("href")).toContain(
    "google.com/maps",
  );
});

function bookingView(overrides: Partial<BookingView>): BookingView {
  return { ...bookingViewFixture({ session: SESSIONS.womenThursday, token: TOKEN }), ...overrides };
}

async function renderBooking(view: BookingView) {
  const onCopyLink = vi.fn<() => void>();
  const rendered = await renderWithRouter(
    <BookingLinkView
      calendarHref="/calendar"
      fresh={false}
      link="https://marvetta.com/kraftmuaythai/booking/tok"
      locale="en-GB"
      onCopyLink={onCopyLink}
      view={view}
      viewerTimeZone={null}
    >
      {null}
    </BookingLinkView>,
  );
  return Object.assign(rendered, { onCopyLink });
}

test("the booking link says how it was paid and where cancelling stands", async () => {
  const base = bookingView({});
  const states: ReadonlyArray<[Partial<BookingView>, RegExp]> = [
    [
      {
        cancellation: {
          state: "windowPassed",
          until: SESSIONS.womenThursday.startsAt - 86_400_000,
        },
      },
      /closed Wednesday/,
    ],
    [{ cancellation: { state: "courseStarted", until: null } }, /course has started/],
    [{ cancellation: { state: "nothingToCancel", until: null } }, /nothing left to cancel/],
  ];
  for (const [overrides, text] of states) {
    using _view = await renderBooking({ ...base, ...overrides });
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByRole("link", { name: m.site_booking_cancel_button({}, en) })).toBeNull();
  }

  using view = await renderBooking({
    ...base,
    order: { ...base.order, paidAt: 1, paymentMethod: "swish", status: "paid" },
  });
  expect(screen.getByText(/paid with Swish/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.site_booking_copy({}, en) }));
  expect(view.onCopyLink).toHaveBeenCalledOnce();
});

test("a demo studio's booking link says it's wiped tonight and that no email was sent", async () => {
  const base = bookingView({});
  {
    using _view = await renderBooking(base);
    expect(screen.queryByText(m.site_booking_demo_note({}, en))).toBeNull();
  }
  using _view = await renderBooking({ ...base, studio: { ...base.studio, demo: true } });
  expect(screen.getByRole("note").textContent).toBe(m.site_booking_demo_note({}, en));
});

test("a course's booking link lists every date and adds them all at once", async () => {
  const base = bookingView({});
  const first = base.sessions[0]!;
  using _view = await renderBooking({
    ...base,
    offering: { ...base.offering, kind: "course" },
    order: { ...base.order, paidAt: 1, paymentMethod: "card", status: "paid" },
    sessions: [
      first,
      {
        ...first,
        bookingId: fakeId<"bookings">("b2"),
        cancelReason: "Coach is ill",
        localDate: "2026-12-24",
        sessionStatus: "cancelled",
      },
      { ...first, bookingId: fakeId<"bookings">("b3"), localDate: "2026-12-31" },
    ],
  });

  expect(screen.getByText(m.site_booking_dates({}, en))).toBeTruthy();
  expect(screen.getByText(/paid by card/)).toBeTruthy();
  expect(screen.getByText(/Cancelled by Kraft Muay Thai: Coach is ill/)).toBeTruthy();
  expect(
    screen.getByRole("link", { name: m.site_booking_add_calendar_all({ count: 3 }, en) }),
  ).toBeTruthy();
  expect(screen.getByText(/Cancel the whole course/)).toBeTruthy();
});

test("a fresh booking without a place to show skips the address", async () => {
  const base = bookingView({});
  using _view = await renderWithRouter(
    <BookingLinkView
      calendarHref="/calendar"
      fresh
      link="https://marvetta.com/kraftmuaythai/booking/tok"
      locale="en-GB"
      onCopyLink={vi.fn<() => void>()}
      view={{
        ...base,
        sessions: base.sessions.map((row) => ({ ...row, location: null })),
        studio: { ...base.studio, location: null },
      }}
      viewerTimeZone="America/New_York"
    >
      {null}
    </BookingLinkView>,
  );

  expect(screen.getByText(m.site_booking_new_title({}, en))).toBeTruthy();
  expect(screen.queryByText(m.site_booking_where({}, en))).toBeNull();
  expect(screen.getByText(/your time/)).toBeTruthy();
});

test("a session with few spots left says so loudly", async () => {
  const studio = toPublicStudio(studioDoc());
  using _view = await renderWithRouter(
    <SessionCard
      locale="en-GB"
      session={publicSessionFixture({ spotsLeft: 2 })}
      studio={studio}
      today="2026-12-15"
      viewerTimeZone={null}
    />,
  );

  const chip = screen.getByText(m.site_spots_left({ count: 2 }, en));
  expect(chip.dataset["tone"]).toBeUndefined();
});

test("the about section without a bio, and a place without directions", async () => {
  const location = studioDoc().location!;
  const studio = toPublicStudio(
    studioDoc({ location: { ...location, directions: { en: "", sv: "" } } }),
  );
  using _view = await renderWithRouter(
    <StudioHomeView
      locale="en-GB"
      offerings={[]}
      page={{ bio: { en: "", sv: "" }, faq: [], highlights: [], testimonials: [] }}
      studio={studio}
      today="2026-12-15"
      upcoming={[]}
      viewerTimeZone={null}
    />,
  );

  expect(screen.getByText("Thai boxing for everyone on Södermalm.")).toBeTruthy();
  expect(screen.queryByText(m.site_visit_directions({}, en))).toBeNull();
});

test("a booking paid at the studio, a session the studio called off, a door without directions", async () => {
  const base = bookingView({});
  const location = base.studio.location!;
  using _view = await renderBooking({
    ...base,
    order: { ...base.order, paidAt: 1, status: "paid" },
    sessions: base.sessions.map((row) => ({
      ...row,
      location: { ...location, directions: { en: "", sv: "" } },
      sessionStatus: "cancelled" as const,
    })),
  });

  expect(screen.getByText(/paid at the studio/)).toBeTruthy();
  expect(
    screen.getByText(m.site_booking_session_cancelled({ studio: "Kraft Muay Thai" }, en)),
  ).toBeTruthy();
  expect(screen.queryByText(/Down the stairs/)).toBeNull();
});
