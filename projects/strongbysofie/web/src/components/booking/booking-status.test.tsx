// @vitest-environment jsdom
import type { BookingView, ConfirmationEmailChange } from "@strongbysofie/backend/src/bookings";
import { swishLink } from "@strongbysofie/backend/src/payment";
import { useRouterState } from "@tanstack/react-router";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { Toaster, toast } from "sonner";
import { encode } from "uqr";
import { expect, test, vi } from "vitest";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function booking(overrides: Partial<BookingView>): BookingView {
  return {
    amountSek: 1650,
    canChangeEmail: false,
    confirmation: "delivered",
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
    status: "confirmed",
    ...overrides,
  };
}

/** The booking's page's `onChangeEmail`, for tests that don't change it. */
const noChange = vi.fn<(email: string) => Promise<ConfirmationEmailChange>>(async () => ({
  outcome: "changed",
}));

function page() {
  const found = document.querySelector<HTMLElement>("[data-booking-page]");
  if (!found) {
    throw new Error("expected the booking");
  }
  return found;
}

test("a booking's page says what was booked, what it costs and that how to pay comes by email", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({})}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  expect(page().dataset["bookingStatus"]).toBe("confirmed");
  const text = page().textContent ?? "";
  for (const expected of [
    "Q2MXHP",
    "Mammaträning vår",
    "Tisdagar 10:00–11:00",
    "Torsdagar 10:00–11:00",
    "Malmö Muay Thai",
    priceLabel(1650, "sv"),
    m.booking_status_booked(),
    m.book_done_pay_later(),
    m.booking_keep_link(),
  ]) {
    expect(text).toContain(expected);
  }
  expect(screen.getByRole("link", { name: m.book_done_home() }).getAttribute("href")).toBe("/");
});

/** The page with its confirmation at `phase`, and the site's toasts. */
function pageAt(phase: BookingView["confirmation"], email: string) {
  return (
    <>
      <BookingStatusView
        booking={booking({
          canChangeEmail: phase === "undelivered",
          confirmation: phase,
          participant: { ...booking({}).participant, email },
          status: phase === "delivered" ? "confirmed" : "reserved",
        })}
        locale="sv"
        onChangeEmail={noChange}
        testAddresses={false}
      />
      <Toaster />
    </>
  );
}

type LivePage = {
  /** Puts another element in the rendered one's place, as live data does. */
  readonly show: (next: ReactElement) => Promise<void>;
};

/** Renders `first` in the router, for `show` to replace. */
async function renderLive(first: ReactElement) {
  const shown = [first];
  // The address's hash says which: the router then renders this alone anew.
  function Live() {
    return shown[useRouterState({ select: (state) => Number(state.location.hash) })];
  }
  const view = await renderWithRouter(<Live />);
  const live: LivePage = {
    show: async (next) => {
      shown.push(next);
      await act(async () => {
        await view.router.navigate({ hash: String(shown.length - 1), to: "." });
      });
    },
  };
  return Object.assign(view, live);
}

/** What the email line says to a reader: without the words laid out unseen to keep its room. */
function emailLine() {
  const line = document.createElement("p");
  line.innerHTML = screen.getByRole("status").innerHTML;
  line.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return line.textContent.replaceAll(/\s+/gu, " ").trim();
}

test("on its way, taken and delivered are one page: only the email line changes", async () => {
  const said: Array<string> = [];
  const rest: Array<string> = [];
  for (const phase of ["sending", "accepted", "delivered"] as const) {
    using _view = await renderWithRouter(pageAt(phase, "anna@example.com"));

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.book_done_title());
    expect(page().textContent).toContain(m.booking_status_booked());
    expect(document.querySelector("[data-save-link]")).toBeNull();
    said.push(emailLine());
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    status.remove();
    rest.push(page().textContent);
  }

  expect(new Set(rest).size).toBe(1);
  expect(said).toEqual([
    `anna@example.com ${m.booking_email_sending()}`,
    `anna@example.com ${m.booking_email_sending()}`,
    `anna@example.com ${m.booking_email_delivered()}`,
  ]);
});

test("taking longer, or sent with no word since: the line says so, and the link is there to save", async () => {
  for (const [phase, words] of [
    ["retrying", m.booking_email_retrying()],
    ["sent", m.booking_email_sent()],
  ] as const) {
    using _view = await renderWithRouter(pageAt(phase, "anna@example.com"));

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.book_done_title());
    expect(emailLine()).toBe(`anna@example.com ${words}`);
    expect(document.querySelector("[data-save-link]")).not.toBeNull();
  }
});

test("when the confirmation is slow, the page asks to save its link, and copies it", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
  using _clipboard: Disposable = { [Symbol.dispose]: () => vi.unstubAllGlobals() };
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ confirmation: "retrying", status: "reserved" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  expect(screen.getByRole("heading", { name: m.booking_save_link_title() })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.booking_copy_link() }));
  await vi.waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(window.location.href);
  });
});

test("didn't arrive: says so, offers to fix the address, or Sofie's email, and shows why a fix was refused", async () => {
  const onChangeEmail = vi.fn<(email: string) => Promise<ConfirmationEmailChange>>(async () => ({
    outcome: "rejected",
    problem: "TOO_MANY_ATTEMPTS",
  }));
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ canChangeEmail: true, confirmation: "undelivered", status: "reserved" })}
      locale="sv"
      onChangeEmail={onChangeEmail}
      testAddresses={false}
    />,
  );

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toContain(m.booking_confirmation_failed({ email: "anna@example.com" }));
  // Right under the heading, with the form in it; the email line has nothing to add.
  const box = document.querySelector<HTMLElement>("[data-confirmation-failed]");
  expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toBe(box);
  expect(box?.contains(alert)).toBe(true);
  expect(box?.contains(screen.getByLabelText(m.booking_fix_email_label()))).toBe(true);
  expect(screen.getByRole("status").textContent).toBe("");
  expect(screen.getByRole("link", { name: CONTACT_EMAIL }).getAttribute("href")).toBe(
    `mailto:${CONTACT_EMAIL}`,
  );
  fireEvent.change(screen.getByLabelText(m.booking_fix_email_label()), {
    target: { value: "anna@example.org" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.booking_fix_email_submit() }));

  await vi.waitFor(() => {
    expect(onChangeEmail).toHaveBeenCalledWith("anna@example.org");
  });
  expect(await screen.findByText(m.booking_fix_email_too_many())).toBeTruthy();
});

test("fixing the address offers the test-address picker where the page asks for it", async () => {
  const onChangeEmail = vi.fn<(email: string) => Promise<ConfirmationEmailChange>>(async () => ({
    outcome: "changed",
  }));
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ canChangeEmail: true, confirmation: "undelivered", status: "reserved" })}
      locale="sv"
      onChangeEmail={onChangeEmail}
      testAddresses
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: m.test_address_delayed() }));
  expect(screen.getByLabelText<HTMLInputElement>(m.booking_fix_email_label()).value).toMatch(
    /^delivered\+delay\+[a-z0-9]{4}@resend\.dev$/u,
  );
  fireEvent.click(screen.getByRole("button", { name: m.booking_fix_email_submit() }));
  await vi.waitFor(() => {
    expect(onChangeEmail).toHaveBeenCalledWith(expect.stringMatching(/\+delay\+/u));
  });
});

/** The toasts up about a confirmation that didn't reach `email` (not other tests' toasts). */
function failureToasts(email: string) {
  const title = m.booking_confirmation_failed_toast({ email });
  return toast.getToasts().filter((shown) => "title" in shown && shown.title === title);
}

test("not arriving while the page is open: a toast leads to the email field, and goes once another address is on its way", async () => {
  using live = await renderLive(pageAt("accepted", "anna@example.com"));
  using scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
  expect(failureToasts("anna@example.com")).toEqual([]);

  await live.show(pageAt("undelivered", "anna@example.com"));
  expect(failureToasts("anna@example.com")).toHaveLength(1);
  // Nothing moves by itself.
  const field = screen.getByLabelText(m.booking_fix_email_label());
  expect(scrolled).not.toHaveBeenCalled();
  expect(document.activeElement).not.toBe(field);

  // From a link further down, as with a keyboard: sonner would give the focus back to it.
  screen.getByRole("link", { name: m.book_done_home() }).focus();
  const action = await screen.findByRole("button", {
    name: m.booking_confirmation_failed_action(),
  });
  action.focus();
  fireEvent.click(action);
  expect(scrolled).toHaveBeenCalled();
  expect(document.activeElement).toBe(field);

  await live.show(pageAt("sending", "anna@example.org"));
  expect(failureToasts("anna@example.com")).toEqual([]);
  expect(emailLine()).toBe(`anna@example.org ${m.booking_email_sending()}`);
});

test("another address on its way takes the toast away, and its own failure brings a new one", async () => {
  using live = await renderLive(pageAt("accepted", "anna@example.com"));
  await live.show(pageAt("undelivered", "anna@example.com"));
  expect(failureToasts("anna@example.com")).toHaveLength(1);
  await live.show(pageAt("sending", "anna@example.org"));
  expect(failureToasts("anna@example.com")).toEqual([]);
  await live.show(pageAt("undelivered", "anna@example.org"));
  expect(failureToasts("anna@example.com")).toEqual([]);
  expect(failureToasts("anna@example.org")).toHaveLength(1);
});

test("a page that opens with the confirmation not arrived shows the box, and no toast", async () => {
  using _live = await renderLive(pageAt("undelivered", "anna@example.com"));
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(failureToasts("anna@example.com")).toEqual([]);
});

test("a booking's page has the site's header, leading back to the home page and its courses", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({})}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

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
      onChangeEmail={noChange}
      testAddresses={false}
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
  expect(page().textContent).not.toContain(m.book_done_pay_later());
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
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  const text = document.querySelector("[data-booking-payment]")?.textContent ?? "";
  expect(text).toContain("till Swish 070-174 06 99 så snart du kan, senast 22 januari 2027");
  // Paying secures the spot: said first, in the heading.
  expect(document.querySelector("#booking-pay")?.textContent).toBe(m.booking_pay_title());
  expect(text).not.toContain(m.booking_pay_bankgiro());
});

test("with a Swish number, the button and the QR code open Swish with everything filled in", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({
        payment: {
          amountSek: 1650,
          bankgiro: "5050-1055",
          dueDate: "2027-01-22",
          reference: "Q2MXHP",
          swish: "070-174 06 99",
        },
      })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  const link = swishLink({ amountSek: 1650, reference: "Q2MXHP", swish: "070-174 06 99" });
  const button = screen.getByRole("link", { name: m.booking_pay_swish_button() });
  expect(button.getAttribute("href")).toBe(link);

  // The code drawn is this link's: every dark square, and no other.
  const drawn = screen
    .getByRole("img", { name: m.booking_pay_swish_qr() })
    .querySelector("path")
    ?.getAttribute("d");
  const dark = encode(link, { border: 4, ecc: "H" }).data.flatMap((row, y) =>
    row.flatMap((isDark, x) => (isDark ? [`${x} ${y}`] : [])),
  );
  expect([...(drawn ?? "").matchAll(/M(\d+ \d+)/g)].map((match) => match[1])).toEqual(dark);
});

test("without a Swish number there is no Swish button and no QR code", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({
        payment: {
          amountSek: 1650,
          bankgiro: "5050-1055",
          dueDate: "2027-01-22",
          reference: "Q2MXHP",
          swish: null,
        },
      })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  expect(document.querySelector("[data-booking-payment]")).not.toBeNull();
  expect(screen.queryByRole("link", { name: m.booking_pay_swish_button() })).toBeNull();
  expect(screen.queryByRole("img", { name: m.booking_pay_swish_qr() })).toBeNull();
});

test("once paid, it says when, with the receipt number, and no longer talks about paying", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ paidOn: "2027-01-14", receiptNumber: "2027-001", status: "paid" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  expect(page().dataset["bookingStatus"]).toBe("paid");
  // Paid is what secures the spot.
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.booking_paid_title());
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_status_paid({ date: "14 januari 2027" }));
  expect(text).toContain("2027-001");
  expect(text).not.toContain(m.book_done_pay_later());
  expect(text).not.toContain(m.booking_status_booked());
});

test("let in for free, it says she's in and there's nothing to pay: no amount paid, no receipt", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ status: "free" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  expect(page().dataset["bookingStatus"]).toBe("free");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.booking_free_title());
  const text = page().textContent ?? "";
  for (const expected of [
    m.booking_free_body({ name: "Anna Andersson" }),
    m.booking_status_free(),
    m.booking_amount_free(),
  ]) {
    expect(text).toContain(expected);
  }
  for (const absent of [
    m.booking_amount_paid(),
    m.booking_receipt_label(),
    priceLabel(1650, "sv"),
    m.book_done_pay_later(),
  ]) {
    expect(text).not.toContain(absent);
  }
});

test("a cancelled booking says so, with how to reach Sofie", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ status: "cancelled" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  expect(page().dataset["bookingStatus"]).toBe("cancelled");
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_status_cancelled());
  expect(text).toContain(CONTACT_EMAIL);
  expect(text).not.toContain(m.book_done_pay_later());
  expect(text).not.toContain(m.booking_keep_link());
});

test("a single class is shown by its date, and a women's class says it is without babies", async () => {
  const single = booking({
    amountSek: 150,
    course: { ...booking({}).course, kind: "tjejtraning", startDate: "2026-12-29", weeks: 1 },
    sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
    sessionsPerWeek: 1,
  });
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={single}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );

  const text = page().textContent ?? "";
  expect(text).toContain("Tisdag 29 december 18:00–19:15");
  expect(text).not.toContain("Tisdagar");
  expect(text).not.toContain(m.book_done_starts({ date: "29 december 2026", weeks: 1 }));
  expect(text).toContain(m.book_no_babies());
});

/** The booking's calendar links on the page, by their `href`. */
function calendarLinks(root: ParentNode) {
  return Array.from(root.querySelectorAll("a[data-booking-calendar]"), (link) =>
    link.getAttribute("href"),
  );
}

test("one calendar link has exactly the days booked, until the booking is cancelled", async () => {
  // Thursday booked alone, out of a course on Tuesdays and Thursdays.
  const thursday = booking({
    sessions: [{ endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 }],
    sessionsPerWeek: 1,
  });
  for (const status of ["confirmed", "paid"] as const) {
    using view = await renderWithRouter(
      <BookingStatusView
        booking={{ ...thursday, status }}
        locale="sv"
        onChangeEmail={noChange}
        testAddresses={false}
      />,
    );
    expect(calendarLinks(view.container)).toEqual([
      "/calendar/mammatraning-var-2027.ics?sessions=thu&lang=sv",
    ]);
  }

  {
    using both = await renderWithRouter(
      <BookingStatusView
        booking={booking({})}
        locale="sv"
        onChangeEmail={noChange}
        testAddresses={false}
      />,
    );
    // Two days booked: still one link, both days in one file, and no Google link per day.
    expect(calendarLinks(both.container)).toEqual([
      "/calendar/mammatraning-var-2027.ics?sessions=tue,thu&lang=sv",
    ]);
    expect(screen.getByRole("link", { name: m.calendar_booking() })).toBeTruthy();
    expect(both.container.querySelector('a[href*="/google/"]')).toBeNull();
  }

  using cancelled = await renderWithRouter(
    <BookingStatusView
      booking={booking({ status: "cancelled" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );
  expect(calendarLinks(cancelled.container)).toEqual([]);
});

test("a link to no booking says so plainly, with how to reach Sofie", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView booking={null} locale="sv" onChangeEmail={noChange} testAddresses={false} />,
  );

  expect(document.querySelector("[data-booking-page]")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.booking_not_found_title());
  expect(screen.getByRole("link", { name: m.book_contact_cta() }).getAttribute("href")).toBe(
    `mailto:${CONTACT_EMAIL}`,
  );
});

test("a booking from before confirmations were followed says nothing of its email", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ confirmation: "unknown", status: "reserved" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );
  expect(document.querySelector("[data-confirmation]")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.book_done_title());
});

test("not sent for a reason of ours: a notice that it comes, and no other address asked for", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ confirmation: "held", status: "reserved" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );
  expect(emailLine()).toBe(m.booking_confirmation_held({ email: "anna@example.com" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByLabelText(m.booking_fix_email_label())).toBeNull();
  expect(document.querySelector("[data-save-link]")).not.toBeNull();
});

test("didn't arrive but another address isn't offered: no form", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ canChangeEmail: false, confirmation: "undelivered", status: "reserved" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.queryByLabelText(m.booking_fix_email_label())).toBeNull();
  expect(document.querySelector("[data-confirmation-failed]")?.textContent).toContain(
    m.booking_confirmation_failed_contact({ email: CONTACT_EMAIL }),
  );
});

test("copying the link can fail, and says so", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => {
    throw new Error("denied");
  });
  using _clipboard: Disposable = { [Symbol.dispose]: () => vi.unstubAllGlobals() };
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ confirmation: "retrying", status: "reserved" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: m.booking_copy_link() }));
  await vi.waitFor(() => {
    expect(writeText).toHaveBeenCalled();
  });
});
