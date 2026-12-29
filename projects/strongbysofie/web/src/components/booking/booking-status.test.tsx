// @vitest-environment jsdom
import type { BookingView, ConfirmationEmailChange } from "@strongbysofie/backend/src/bookings";
import { swishLink } from "@strongbysofie/backend/src/payment";
import { useRouterState } from "@tanstack/react-router";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import type { ReactElement } from "react";
import { Toaster, toast } from "sonner";
import { encode } from "uqr";
import { expect, test, vi } from "vitest";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { registerLocaleStrategy } from "@/lib/locale-strategy";
import { storeLocaleChoice } from "@/lib/paraglide-setup";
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

/** The toasts that the confirmation didn't arrive. Sonner may still hold another test file's. */
function failureToasts() {
  return toast
    .getToasts()
    .filter((shown) => "title" in shown && shown.title === m.booking_confirmation_failed());
}

/** The one there is; `undefined` when there is none. */
function failureToast() {
  return failureToasts()[0];
}

/** Renders `ui` in the router; `show` puts another in its place, as live data does. */
async function renderLive(ui: ReactElement) {
  let shown = ui;
  function Live() {
    // A navigation renders this anew, with what is live by then.
    useRouterState({ select: (state) => state.location.href });
    return shown;
  }
  const view = await renderWithRouter(<Live />);
  const show = async (next: ReactElement) => {
    shown = next;
    await act(async () => {
      await view.router.navigate({ hash: crypto.randomUUID(), replace: true, to: "." });
    });
  };
  return Object.assign(view, { show });
}

/** The email's row among the booking's facts. */
function emailRow() {
  const row = document.querySelector<HTMLElement>("[data-confirmation]");
  if (!row) {
    throw new Error("expected the email's row");
  }
  return row;
}

const ANNA = "anna@example.com";

/** What the row says in each phase, and whether it spins. */
const ROW = {
  accepted: [m.booking_email_sending, true],
  delivered: [m.booking_email_delivered, false],
  held: [m.booking_email_held, false],
  retrying: [m.booking_email_retrying, true],
  sending: [m.booking_email_sending, true],
  sent: [m.booking_email_sent, false],
  undelivered: [m.booking_email_undelivered, false],
  unknown: [() => "", false],
} as const satisfies Record<BookingView["confirmation"], readonly [() => string, boolean]>;

test("one page in every phase, booked from the start: only the email's row changes", async () => {
  const rest = new Set<string>();
  for (const phase of Object.keys(ROW).filter((key): key is keyof typeof ROW => key in ROW)) {
    const [words, spins] = ROW[phase];
    using _view = await renderWithRouter(pageAt(phase, ANNA));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.book_done_title());
    expect(emailRow().textContent).toContain(ANNA);
    expect(screen.getByRole("status").textContent).toBe(words());
    expect(emailRow().querySelector('[data-slot="spinner"]') !== null).toBe(spins);
    expect(failureToast() !== undefined).toBe(phase === "undelivered");
    // One box for the icon, always there, so the address never wraps anew.
    expect(emailRow().querySelectorAll(":scope > .size-4")).toHaveLength(1);
    emailRow().remove();
    rest.add(page().textContent);
  }
  expect(rest.size).toBe(1);
});

/** The failure toast's "Rätta adressen". */
async function findToastButton() {
  return await vi.waitFor(() => {
    const found = document.querySelector<HTMLElement>("[data-sonner-toast] [data-action]");
    if (!found) {
      throw new Error("expected the toast's button");
    }
    return found;
  });
}

test("the toast speaks the page's language, also when that changes while it is up", async () => {
  using _view = await renderWithRouter(pageAt("undelivered", ANNA));
  const swedish = m.booking_confirmation_failed({}, { locale: "sv" });
  expect(failureToast()).toMatchObject({ title: swedish });
  registerLocaleStrategy();
  using cleanup = new DisposableStack();
  cleanup.defer(() => {
    storeLocaleChoice("sv");
  });
  act(() => {
    storeLocaleChoice("en");
  });
  expect(failureToast()).toMatchObject({
    title: m.booking_confirmation_failed({}, { locale: "en" }),
  });
});

test("the toast pressed as it fades out, solved, does nothing: the next failure has its own", async () => {
  using view = await renderLive(pageAt("undelivered", ANNA));
  const button = await findToastButton();
  await view.show(pageAt("sending", ANNA));
  expect(button.isConnected).toBe(true);
  fireEvent.click(button);
  await view.show(pageAt("undelivered", ANNA));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(failureToast()).toBeDefined();
});

test("didn't arrive: one toast that can't be closed, on load too, gone when solved or left", async () => {
  using view = await renderLive(<StrictMode>{pageAt("undelivered", ANNA)}</StrictMode>);
  expect(failureToast()).toMatchObject({
    description: ANNA,
    dismissible: false,
    duration: Number.POSITIVE_INFINITY,
    title: m.booking_confirmation_failed(),
  });
  expect(failureToasts()).toHaveLength(1);
  await view.show(<StrictMode>{pageAt("sending", ANNA)}</StrictMode>);
  expect(failureToast()).toBeUndefined();
  await view.show(<StrictMode>{pageAt("undelivered", ANNA)}</StrictMode>);
  expect(failureToast()).toBeDefined();
  await act(async () => {
    await view.leave();
  });
  expect(failureToast()).toBeUndefined();
});

test("the toast and the row open the dialog; closed with nothing fixed, the toast is back", async () => {
  using _view = await renderWithRouter(pageAt("undelivered", ANNA));
  const toastButton = await findToastButton();
  const rowButton = within(emailRow()).getByRole("button", { name: m.booking_fix_email_action() });
  for (const opener of [toastButton, rowButton]) {
    fireEvent.click(opener);
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(ANNA);
    expect(failureToast()).toBeUndefined();
    using animations = heldAnimations();
    fireEvent.click(within(dialog).getByRole("button", { name: m.close_label() }));
    // Not over the dialog on its way out.
    expect(failureToast()).toBeUndefined();
    await act(async () => {
      animations.finish();
    });
    await vi.waitFor(() => {
      expect(dialog.isConnected).toBe(false);
      expect(failureToast()).toBeDefined();
      expect(document.activeElement).toBe(rowButton);
    });
  }
});

/** Exit animations that run until `finish`: jsdom has none, so Base UI wouldn't wait. */
function heldAnimations() {
  const finished = Promise.withResolvers<void>();
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [{ finished: finished.promise }],
  });
  return Object.assign(
    { [Symbol.dispose]: () => Reflect.deleteProperty(Element.prototype, "getAnimations") },
    { finish: finished.resolve },
  );
}

test("saved: the dialog fades out as it was, still sending, while the page has moved on", async () => {
  using view = await renderLive(pageAt("undelivered", ANNA));
  fireEvent.click(within(emailRow()).getByRole("button", { name: m.booking_fix_email_action() }));
  const dialog = await screen.findByRole("dialog");
  // The address that failed is there to correct.
  fireEvent.change(within(dialog).getByDisplayValue(ANNA), {
    target: { value: "anna@example.org" },
  });
  using animations = heldAnimations();
  fireEvent.click(within(dialog).getByRole("button", { name: m.booking_fix_email_submit() }));
  await vi.waitFor(() => {
    expect(dialog.hasAttribute("data-closed")).toBe(true);
  });
  const sending = dialog.innerHTML;
  await view.show(pageAt("sending", "anna@example.org"));

  expect(within(dialog).getByRole("button", { busy: true })).toBeTruthy();
  expect(dialog.innerHTML).toBe(sending);
  expect(emailRow().textContent).toContain("anna@example.org");
  await act(async () => {
    animations.finish();
  });
  await vi.waitFor(() => {
    expect(dialog.isConnected).toBe(false);
  });
  expect(failureToast()).toBeUndefined();
});

test("the dialog closes by itself when there is nothing left to fix, and stays closed at the next failure", async () => {
  using view = await renderLive(pageAt("undelivered", ANNA));
  fireEvent.click(within(emailRow()).getByRole("button", { name: m.booking_fix_email_action() }));
  await screen.findByRole("dialog");
  // An admin sent it again.
  await view.show(pageAt("sending", ANNA));
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  await view.show(pageAt("undelivered", ANNA));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(failureToast()).toBeDefined();
});

test("the dialog refuses the same address, shows a refusal on the field, and sends a new one", async () => {
  const onChangeEmail = vi
    .fn<(email: string) => Promise<ConfirmationEmailChange>>()
    .mockResolvedValueOnce({ outcome: "rejected", problem: "TOO_MANY_ATTEMPTS" })
    .mockResolvedValueOnce({ outcome: "changed" });
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ canChangeEmail: true, confirmation: "undelivered", status: "reserved" })}
      locale="sv"
      onChangeEmail={onChangeEmail}
      testAddresses
    />,
  );
  fireEvent.click(within(emailRow()).getByRole("button", { name: m.booking_fix_email_action() }));
  const dialog = within(await screen.findByRole("dialog"));
  const submit = dialog.getByRole("button", { name: m.booking_fix_email_submit() });

  fireEvent.click(submit);
  expect(await dialog.findByText(m.booking_fix_email_same())).toBeTruthy();
  expect(onChangeEmail).not.toHaveBeenCalled();

  fireEvent.change(dialog.getByDisplayValue(ANNA), { target: { value: "anna@example.org" } });
  fireEvent.click(submit);
  expect(await dialog.findByText(m.booking_fix_email_too_many())).toBeTruthy();
  expect(onChangeEmail).toHaveBeenLastCalledWith("anna@example.org");

  fireEvent.click(dialog.getByRole("button", { name: m.test_address_delayed() }));
  fireEvent.click(submit);
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(onChangeEmail).toHaveBeenLastCalledWith(expect.stringMatching(/\+delay\+/u));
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
    using view = await renderLive(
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
