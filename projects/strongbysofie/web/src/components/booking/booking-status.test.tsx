// @vitest-environment jsdom
import type { BookingView } from "@strongbysofie/backend/src/bookings";
import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { calendarPopovers } from "@/test/calendarPopover";
import { renderWithRouter } from "@/test/renderWithRouter";

function booking(overrides: Partial<BookingView>): BookingView {
  return {
    amountSek: 1650,
    confirmationEmailed: true,
    course: {
      id: "course-mamma",
      kind: "mammatraning",
      slug: "mammatraning-var-2027",
      startDate: "2027-01-19",
      title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
    paidOn: null,
    participant: { email: "anna@example.com", name: "Anna Andersson" },
    payment: null,
    receiptNumber: null,
    reference: "Q2MXHP",
    sessions: [
      { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
      { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
    ],
    sessionsPerWeek: 2,
    status: "booked",
    ...overrides,
  };
}

function page() {
  const found = document.querySelector<HTMLElement>("[data-booking-page]");
  if (!found) {
    throw new Error("expected the booking");
  }
  return found;
}

test("a booking's page says what was booked, what it costs and that the invoice comes by email", async () => {
  using _view = await renderWithRouter(<BookingStatusView booking={booking({})} locale="sv" />);

  expect(page().dataset["bookingStatus"]).toBe("booked");
  const text = page().textContent ?? "";
  for (const expected of [
    "Q2MXHP",
    "Mammaträning vår",
    "Tisdagar 10:00–11:00",
    "Torsdagar 10:00–11:00",
    "Malmö Muay Thai",
    priceLabel(1650, "sv"),
    m.booking_status_booked(),
    m.book_done_invoice(),
    m.book_done_email({ email: "anna@example.com" }),
    m.booking_keep_link(),
  ]) {
    expect(text).toContain(expected);
  }
  expect(screen.getByRole("link", { name: m.book_done_home() }).getAttribute("href")).toBe("/");
});

test("while the confirmation is still being tried, the page says it comes shortly and to keep the link", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView booking={booking({ confirmationEmailed: false })} locale="sv" />,
  );

  expect(page().dataset["bookingStatus"]).toBe("booked");
  const text = page().textContent ?? "";
  expect(text).toContain(m.book_done_title());
  expect(text).toContain("Bekräftelsen kommer strax till anna@example.com");
  expect(text).not.toContain(m.book_done_email({ email: "anna@example.com" }));
  expect(
    document
      .querySelector("[data-confirmation-emailed]")
      ?.getAttribute("data-confirmation-emailed"),
  ).toBe("false");
});

test("a booking's page has the site's header, leading back to the home page and its courses", async () => {
  using _view = await renderWithRouter(<BookingStatusView booking={booking({})} locale="sv" />);

  const header = within(screen.getByRole("banner"));
  expect(header.getByRole("link", { name: m.book_home_label() }).getAttribute("href")).toBe("/");
  expect(header.getByRole("link", { name: m.home_book_now() }).getAttribute("href")).toBe(
    "/#courses",
  );
});

test("with a bankgiro and Swish to pay to, it says what to pay, where, marked with what and by when", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({
        payment: {
          amountSek: 1650,
          bankgiro: "5050-1055",
          dueDate: "2027-01-22",
          reference: "Q2MXHP",
          swish: "123 123 45 67",
        },
      })}
      locale="sv"
    />,
  );

  const payment = document.querySelector<HTMLElement>("[data-booking-payment]");
  const said = m.booking_pay_body({
    amount: priceLabel(1650, "sv"),
    date: "22 januari 2027",
    reference: "Q2MXHP",
    to: "bankgiro 5050-1055 eller Swish 123 123 45 67",
  });
  expect(payment?.textContent).toContain(said);
  expect(page().textContent).toContain(m.booking_status_booked_pay({ date: "22 januari 2027" }));
  expect(page().textContent).not.toContain(m.book_done_invoice());
  expect(page().textContent).toContain(m.booking_pay_next({ date: "22 januari 2027" }));
});

test("with only Swish, it names only Swish", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({
        payment: {
          amountSek: 1650,
          bankgiro: null,
          dueDate: "2027-01-22",
          reference: "Q2MXHP",
          swish: "070-174 06 99",
        },
      })}
      locale="sv"
    />,
  );

  const text = document.querySelector("[data-booking-payment]")?.textContent ?? "";
  expect(text).toContain("till Swish 070-174 06 99 senast 22 januari 2027");
  expect(text).not.toContain(m.booking_pay_bankgiro());
});

test("once paid, it says when, with the receipt number, and no longer talks about the invoice", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ paidOn: "2027-01-14", receiptNumber: "SBS-2027-0001", status: "paid" })}
      locale="sv"
    />,
  );

  expect(page().dataset["bookingStatus"]).toBe("paid");
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_status_paid({ date: "14 januari 2027" }));
  expect(text).toContain("SBS-2027-0001");
  expect(text).not.toContain(m.book_done_invoice());
  expect(text).not.toContain(m.booking_status_booked());
});

test("a cancelled booking says so, with how to reach Sofie", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView booking={booking({ status: "cancelled" })} locale="sv" />,
  );

  expect(page().dataset["bookingStatus"]).toBe("cancelled");
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_status_cancelled());
  expect(text).toContain(CONTACT_EMAIL);
  expect(text).not.toContain(m.book_done_invoice());
  expect(text).not.toContain(m.booking_keep_link());
});

test("a single class is shown by its date, and a women's class says it is without babies", async () => {
  const single = booking({
    amountSek: 150,
    course: { ...booking({}).course, kind: "tjejtraning", startDate: "2026-12-29", weeks: 1 },
    sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
    sessionsPerWeek: 1,
  });
  using _view = await renderWithRouter(<BookingStatusView booking={single} locale="sv" />);

  const text = page().textContent ?? "";
  expect(text).toContain("Tisdag 29 december 18:00–19:15");
  expect(text).not.toContain("Tisdagar");
  expect(text).not.toContain(m.book_done_starts({ date: "29 december 2026", weeks: 1 }));
  expect(text).toContain(m.book_no_babies());
});

test("the calendar links are for exactly the days booked, until the booking is cancelled", async () => {
  // Thursday booked alone, out of a course on Tuesdays and Thursdays.
  const thursday = booking({
    sessions: [{ endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 }],
    sessionsPerWeek: 1,
  });
  for (const status of ["booked", "paid"] as const) {
    using view = await renderWithRouter(
      <BookingStatusView booking={{ ...thursday, status }} locale="sv" />,
    );
    const [calendar, ...others] = calendarPopovers(view.container);
    expect(others).toEqual([]);
    expect(calendar?.hrefs).toEqual([
      "/calendar/mammatraning-var-2027.ics?sessions=thu",
      "/calendar/mammatraning-var-2027/google/thu",
    ]);
  }

  {
    using both = await renderWithRouter(<BookingStatusView booking={booking({})} locale="sv" />);
    expect(calendarPopovers(both.container)[0]?.hrefs).toEqual([
      "/calendar/mammatraning-var-2027.ics?sessions=tue,thu",
      "/calendar/mammatraning-var-2027/google/tue",
      "/calendar/mammatraning-var-2027/google/thu",
    ]);
  }

  using cancelled = await renderWithRouter(
    <BookingStatusView booking={booking({ status: "cancelled" })} locale="sv" />,
  );
  expect(calendarPopovers(cancelled.container)).toEqual([]);
});

test("a link to no booking says so plainly, with how to reach Sofie", async () => {
  using _view = await renderWithRouter(<BookingStatusView booking={null} locale="sv" />);

  expect(document.querySelector("[data-booking-page]")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.booking_not_found_title());
  expect(screen.getByRole("link", { name: m.book_contact_cta() }).getAttribute("href")).toBe(
    `mailto:${CONTACT_EMAIL}`,
  );
});
