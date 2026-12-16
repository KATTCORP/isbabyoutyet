// @vitest-environment jsdom
import type { BookingView } from "@strongbysofie/backend/src/bookings";
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function booking(overrides: Partial<BookingView>): BookingView {
  return {
    amountSek: 1650,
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
    receiptNumber: null,
    reference: "SBS7KQ2MXHP",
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
    "SBS7KQ2MXHP",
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

test("a link to no booking says so plainly, with how to reach Sofie", async () => {
  using _view = await renderWithRouter(<BookingStatusView booking={null} locale="sv" />);

  expect(document.querySelector("[data-booking-page]")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.booking_not_found_title());
  expect(screen.getByRole("link", { name: m.book_contact_cta() }).getAttribute("href")).toBe(
    `mailto:${CONTACT_EMAIL}`,
  );
});
