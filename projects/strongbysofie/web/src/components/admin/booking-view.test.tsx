// @vitest-environment jsdom
import type { PaymentMethod } from "@strongbysofie/backend/src/bookings";
import { fireEvent, screen, within } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";
import { toast } from "sonner";

import type { BookingActions } from "@/components/admin/booking-actions";
import type { OnDownloadReceipts } from "@/components/admin/download-receipts-button";
import { AdminBookingView, BookingMissingView } from "@/components/admin/booking-view";
import type { OpenedBooking } from "@/lib/admin-bookings";
import type { BookingAdminErrorCode } from "@/lib/admin-errors";
import type { BookingFilter } from "@/lib/booking-filter";
import { priceLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import { TJEJ_COURSE, bookingId, openedBooking } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

const ANNA = openedBooking({});
const BEA_PAID = openedBooking({
  details: {
    babyAge: null,
    health: "",
    instagramHandle: null,
  },
  id: bookingId("booking-bea"),
  paidOn: "2027-01-14",
  participant: {
    ...ANNA.participant,
    email: "bea@example.com",
    name: "Bea Berg",
    phone: null,
  },
  paymentMethod: "swish",
  receiptNumber: "2027-001",
  reference: "AB2222",
  sessions: ANNA.sessions.slice(1),
  status: "paid",
});
const CIA_CANCELLED = openedBooking({
  id: bookingId("booking-cia"),
  participant: { ...ANNA.participant, name: "Cia Ceder" },
  reference: "SBSCIAC2222",
  status: "cancelled",
});

type MarkPaid = BookingActions["onMarkPaid"];
type Cancel = BookingActions["onCancel"];
type LetInFree = BookingActions["onLetInFree"];

const NO_FILTER: BookingFilter = { course: null, status: null };

/** The booking's page on 15 January 2027. */
async function renderBooking(opts: {
  booking: OpenedBooking;
  filter: BookingFilter;
  onCancel: Cancel;
  onLetInFree: LetInFree;
  onMarkPaid: MarkPaid;
}) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-15T09:00:00.000Z"));
  const onDownloadReceipts = vi.fn<OnDownloadReceipts>().mockResolvedValue(undefined);
  const view = await renderWithRouter(
    <AdminBookingView
      actions={{
        onCancel: opts.onCancel,
        onLetInFree: opts.onLetInFree,
        onMarkPaid: opts.onMarkPaid,
        receiptCounters: [
          { next: 74, year: 2026 },
          { next: 2, year: 2027 },
        ],
        today: "2027-01-15",
      }}
      booking={opts.booking}
      filter={opts.filter}
      locale="sv"
      onDownloadReceipts={onDownloadReceipts}
    />,
  );
  const disposeView = view[Symbol.dispose];
  return Object.assign(view, {
    onDownloadReceipts,
    [Symbol.dispose]() {
      disposeView.call(view);
      vi.useRealTimers();
    },
  });
}

function paying() {
  return vi.fn<MarkPaid>().mockResolvedValue({ alreadyPaid: false, receiptNumber: "2027-002" });
}

function refusing(code: BookingAdminErrorCode) {
  return new ConvexError({ code });
}

function lettingIn() {
  return vi.fn<LetInFree>().mockResolvedValue({ already: null });
}

function cancelling() {
  return vi.fn<Cancel>().mockResolvedValue(undefined);
}

function pickDay(day: string) {
  fireEvent.change(screen.getByLabelText(m.admin_booking_paid_on()), { target: { value: day } });
}

function pickMethod(method: PaymentMethod) {
  fireEvent.change(screen.getByLabelText(m.admin_booking_method()), { target: { value: method } });
}

function hrefOf(name: string) {
  return screen.getByRole("link", { name }).getAttribute("href");
}

function pageText() {
  return document.querySelector("[data-booking]")?.textContent ?? "";
}

test("a booking's page shows everything about it, and leads back to the list as it was", async () => {
  {
    using _view = await renderBooking({
      booking: ANNA,
      filter: { course: "course-mamma", status: "booked" },
      onCancel: cancelling(),
      onLetInFree: lettingIn(),
      onMarkPaid: paying(),
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Anna Andersson");
    for (const expected of [
      m.admin_booking_status_booked(),
      "Mammaträning vår",
      "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
      "anna@example.com",
      m.admin_bookings_phone(),
      "NA2222",
      "4 månader",
      "@anna.tranar",
      m.admin_bookings_health(),
      "Lite ont i axeln",
      m.admin_bookings_emails_none(),
    ]) {
      expect(pageText()).toContain(expected);
    }
    expect(hrefOf(m.admin_bookings_back())).toBe(
      "/admin/bookings?course=course-mamma&status=booked",
    );
    expect(hrefOf("Mammaträning vår")).toBe("/admin/courses/course-mamma");
    expect(hrefOf("070-174 06 05")).toBe("tel:+46701740605");
    expect(hrefOf(m.admin_booking_history())).toBe("/admin/advanced/activity?reference=NA2222");
    expect(screen.queryByRole("button", { name: m.admin_receipt_download() })).toBeNull();
  }
  // Opened from anywhere else: back to every booking.
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });
  expect(hrefOf(m.admin_bookings_back())).toBe("/admin/bookings");
});

test("a booking without a phone number says nothing about one", async () => {
  using _view = await renderBooking({
    booking: BEA_PAID,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });
  expect(pageText()).not.toContain(m.admin_bookings_phone());
  expect(document.querySelector('a[href^="tel:"]')).toBeNull();
});

test("a paid booking has its receipt to download, busy with one text until it is there, and no actions", async () => {
  using view = await renderBooking({
    booking: BEA_PAID,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });
  for (const expected of [
    m.admin_booking_status_paid(),
    "2027-001",
    "14 januari 2027",
    m.admin_payment_swish(),
    "Torsdagar 10:00–11:00",
    m.admin_booking_paid_no_cancel(),
  ]) {
    expect(pageText()).toContain(expected);
  }
  // Nothing written under health, and no baby age given: neither is shown.
  expect(pageText()).not.toContain(m.admin_bookings_health());
  expect(pageText()).not.toContain(m.admin_bookings_baby_age());
  expect(screen.queryByRole("button", { name: m.admin_booking_cancel() })).toBeNull();
  expect(screen.queryByRole("button", { name: m.admin_booking_mark_paid_submit() })).toBeNull();

  const saved = Promise.withResolvers<void>();
  view.onDownloadReceipts.mockReturnValueOnce(saved.promise);
  const button = screen.getByRole<HTMLButtonElement>("button", {
    name: m.admin_receipt_download(),
  });
  fireEvent.click(button);
  await vi.waitFor(() => {
    expect(button.disabled).toBe(true);
  });
  expect(button.textContent).toBe(m.admin_receipts_downloading());
  expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({ bookingId: BEA_PAID.id, kind: "pdf" });
  saved.resolve();
  await vi.waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  expect(button.textContent).toBe(m.admin_receipt_download());
});

test("a cancelled booking offers no actions", async () => {
  using _view = await renderBooking({
    booking: CIA_CANCELLED,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });

  expect(pageText()).toContain(m.admin_booking_status_cancelled());
  expect(screen.queryAllByRole("button")).toEqual([]);
  expect(pageText()).not.toContain(m.admin_booking_paid_no_cancel());
});

test("a deleted course's booking says so, links to no course, and can still be paid or cancelled", async () => {
  using _view = await renderBooking({
    booking: openedBooking({ course: { ...TJEJ_COURSE, deleted: true } }),
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });

  expect(pageText()).toContain(`Tjejpasset vår${m.admin_bookings_course_deleted()}`);
  expect(pageText()).toContain(m.admin_booking_course_deleted_note());
  expect(document.querySelector('a[href^="/admin/courses"]')).toBeNull();
  expect(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() })).toBeTruthy();
  expect(screen.getByRole("button", { name: m.admin_booking_cancel() })).toBeTruthy();
});

test("the payment day and method start empty, and saving without them says so and sends nothing", async () => {
  const onMarkPaid = paying();
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid,
  });

  expect(screen.getByLabelText<HTMLInputElement>(m.admin_booking_paid_on()).value).toBe("");
  const method = screen.getByLabelText<HTMLSelectElement>(m.admin_booking_method());
  expect(method.selectedOptions[0]?.textContent).toBe(m.admin_booking_method_choose());
  expect(method.selectedOptions[0]?.disabled).toBe(true);
  // No day, no year, no series: no number is suggested.
  const sequence = screen.getByLabelText<HTMLInputElement>(m.admin_booking_receipt_number());
  expect(sequence.value).toBe("");
  expect(sequence.disabled).toBe(true);
  expect(screen.getByText(m.admin_booking_receipt_number_wait())).toBeTruthy();
  expect(document.querySelector("[data-receipt-number]")).toBeNull();
  expect(screen.queryByText("2027-")).toBeNull();
  // The hint about a filled-in number only holds its room.
  expect(screen.getByText(m.admin_booking_receipt_number_hint()).ariaHidden).toBe("true");

  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect(await screen.findByText(m.admin_booking_error_paid_on_missing())).toBeTruthy();
  expect(screen.getByText(m.admin_booking_error_method_missing())).toBeTruthy();
  expect(screen.queryByText(m.admin_booking_error_paid_on())).toBeNull();
  expect(onMarkPaid).not.toHaveBeenCalled();

  pickDay("2027-01-14");
  expect(sequence.disabled).toBe(false);
  expect(screen.getByText(m.admin_booking_receipt_number_hint()).ariaHidden).toBeNull();
  expect(sequence.value).toBe("002");
  expect(screen.queryByText(m.admin_booking_receipt_number_wait())).toBeNull();

  // The day alone isn't enough.
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  await vi.waitFor(() => {
    expect(screen.queryByText(m.admin_booking_error_paid_on_missing())).toBeNull();
  });
  expect(await screen.findByText(m.admin_booking_error_method_missing())).toBeTruthy();
  expect(onMarkPaid).not.toHaveBeenCalled();
});

test("a receipt number typed for one year isn't kept for another", async () => {
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });
  const sequence = screen.getByLabelText<HTMLInputElement>(m.admin_booking_receipt_number());

  pickDay("2026-12-30");
  fireEvent.change(sequence, { target: { value: "079" } });
  pickDay("2026-12-29");
  expect(sequence.value).toBe("079");
  // Clearing the date to pick another in the same year keeps it; another year doesn't.
  pickDay("");
  expect(sequence.value).toBe("");
  pickDay("2026-12-28");
  expect(sequence.value).toBe("079");
  pickDay("");
  pickDay("2027-01-02");
  expect(sequence.value).toBe("002");
});

test("marking as paid sends the booking, the day and the method picked, and says the receipt number", async () => {
  const onMarkPaid = paying();
  using announced = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid,
  });

  pickMethod("bankgiro");
  pickDay("2027-01-15");
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  await vi.waitFor(() => {
    expect(onMarkPaid).toHaveBeenCalledOnce();
  });
  expect(onMarkPaid.mock.calls[0]?.[0]).toStrictEqual({
    bookingId: ANNA.id,
    method: "bankgiro",
    paidOn: "2027-01-15",
    receiptSequence: null,
  } satisfies Parameters<MarkPaid>[0]);
  await vi.waitFor(() => {
    expect(announced).toHaveBeenCalledWith(m.admin_booking_paid_toast({ number: "2027-002" }));
  });

  fireEvent.change(screen.getByLabelText(m.admin_booking_paid_on()), {
    target: { value: "2027-01-13" },
  });
  fireEvent.change(screen.getByLabelText(m.admin_booking_method()), { target: { value: "swish" } });
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  await vi.waitFor(() => {
    expect(onMarkPaid).toHaveBeenCalledTimes(2);
  });
  expect(onMarkPaid.mock.calls[1]?.[0]).toMatchObject({ method: "swish", paidOn: "2027-01-13" });
});

test("the receipt number follows the payment's year, and Sofie may type her own", async () => {
  const onMarkPaid = vi
    .fn<MarkPaid>()
    .mockRejectedValueOnce(refusing("RECEIPT_NUMBER_TAKEN"))
    .mockResolvedValue({ alreadyPaid: false, receiptNumber: "2026-080" });
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid,
  });

  const sequence = screen.getByLabelText<HTMLInputElement>(m.admin_booking_receipt_number());
  pickMethod("bankgiro");
  pickDay("2027-01-14");
  expect(screen.getByText("2027-")).toBeTruthy();
  expect(sequence.value).toBe("002");
  expect(
    screen.getByText(m.admin_booking_receipt_number_full({ number: "2027-002" })),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText(m.admin_booking_paid_on()), {
    target: { value: "2026-12-30" },
  });
  expect(screen.getByText("2026-")).toBeTruthy();
  expect(sequence.value).toBe("074");
  expect(
    screen.getByText(m.admin_booking_receipt_number_full({ number: "2026-074" })),
  ).toBeTruthy();

  // As typed while she types, with the full number live, padded as issued once she leaves it.
  fireEvent.change(sequence, { target: { value: "79" } });
  expect(sequence.value).toBe("79");
  expect(
    screen.getByText(m.admin_booking_receipt_number_full({ number: "2026-079" })),
  ).toBeTruthy();
  fireEvent.blur(sequence);
  expect(sequence.value).toBe("079");
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect(
    await screen.findByText(m.admin_booking_error_receipt_taken({ number: "2026-079" })),
  ).toBeTruthy();
  expect(onMarkPaid.mock.calls[0]?.[0]).toMatchObject({
    paidOn: "2026-12-30",
    receiptSequence: 79,
  });

  fireEvent.change(sequence, { target: { value: "x" } });
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect(await screen.findByText(m.admin_booking_error_receipt_invalid())).toBeTruthy();
  expect(onMarkPaid).toHaveBeenCalledOnce();
});

test("a page left open past midnight takes the new day, New Year's Day too", async () => {
  const onMarkPaid = paying();
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid,
  });
  const day = screen.getByLabelText<HTMLInputElement>(m.admin_booking_paid_on());
  expect(day.max).toBe("2027-01-15");

  vi.setSystemTime(new Date("2027-12-31T23:30:00.000Z"));
  // Going into the field is enough for its calendar to offer the new day.
  fireEvent.focusIn(day);
  expect(day.max).toBe("2028-01-01");
  pickMethod("swish");
  pickDay("2028-01-01");
  expect(
    screen.getByText(m.admin_booking_receipt_number_full({ number: "2028-001" })),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  await vi.waitFor(() => {
    expect(onMarkPaid).toHaveBeenCalledOnce();
  });
  expect(onMarkPaid.mock.calls[0]?.[0]).toMatchObject({ paidOn: "2028-01-01" });
});

test("a reference that is no booking's says so, and leads back to the list as it was", async () => {
  using _view = await renderWithRouter(
    <BookingMissingView filter={{ course: "course-mamma", status: "paid" }} />,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.admin_booking_missing());
  expect(hrefOf(m.admin_bookings_back())).toBe("/admin/bookings?course=course-mamma&status=paid");
});

test.each([
  ["in the future", "2027-01-16"],
  ["with a year typed as 27", "0027-01-14"],
])("a payment can't be dated %s, and nothing is sent", async (_what, day) => {
  const onMarkPaid = paying();
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid,
  });

  pickMethod("bankgiro");
  pickDay(day);
  expect(document.querySelector("[data-receipt-number]")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));

  expect(await screen.findByText(m.admin_booking_error_paid_on())).toBeTruthy();
  expect(onMarkPaid).not.toHaveBeenCalled();
});

test("missing seller details stop the receipt, say so and link to the settings", async () => {
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(refusing("SELLER_MISSING")),
  });

  pickMethod("bankgiro");
  pickDay("2027-01-14");
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));

  const alert = await screen.findByRole("alert");
  expect(alert.dataset["errorCode"]).toBe("SELLER_MISSING");
  expect(alert.textContent).toContain(m.admin_booking_error_seller_missing());
  expect(
    within(alert)
      .getByRole("link", { name: m.admin_booking_error_seller_link() })
      .getAttribute("href"),
  ).toBe("/admin/settings");
});

test.each([
  ["BOOKING_CANCELLED", m.admin_booking_error_cancelled],
  ["BOOKING_NOT_FOUND", m.admin_booking_error_not_found],
] as const)("marking as paid says why when the answer is %s", async (code, message) => {
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(refusing(code)),
  });

  pickMethod("bankgiro");
  pickDay("2027-01-14");
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));

  const alert = await screen.findByRole("alert");
  expect(alert.dataset["errorCode"]).toBe(code);
  expect(alert.textContent).toBe(message());
});

test("a date the backend refuses lands on the date, and any other failure says to try again", async () => {
  {
    using _view = await renderBooking({
      booking: ANNA,
      filter: NO_FILTER,
      onCancel: cancelling(),
      onLetInFree: lettingIn(),
      onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(refusing("PAID_ON_INVALID")),
    });
    pickMethod("bankgiro");
    pickDay("2027-01-14");
    fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
    await vi.waitFor(() => {
      expect(screen.getByLabelText(m.admin_booking_paid_on()).getAttribute("aria-invalid")).toBe(
        "true",
      );
    });
    expect(screen.queryByRole("alert")).toBeNull();
  }
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(new Error("socket closed")),
  });
  pickMethod("bankgiro");
  pickDay("2027-01-14");
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect((await screen.findByRole("alert")).textContent).toBe(m.admin_booking_error_unknown());
});

test("cancelling asks first, then cancels that booking", async () => {
  const onCancel = cancelling();
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel,
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_cancel() }));
  expect(
    await screen.findByText(m.admin_booking_cancel_title({ name: "Anna Andersson" })),
  ).toBeTruthy();
  expect(onCancel).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(onCancel).toHaveBeenCalledExactlyOnceWith(ANNA.id);
  });
});

test('under the payment form, after "eller", letting in for free says when to use it, and asks first', async () => {
  const onLetInFree = lettingIn();
  const onMarkPaid = paying();
  using announced = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree,
    onMarkPaid,
  });
  const panel = document.querySelector<HTMLElement>("[data-mark-paid] [data-let-in-free]");
  expect(panel?.textContent).toContain(m.admin_booking_free_or());
  expect(panel?.textContent).toContain(m.admin_booking_free_lead());
  const title = m.admin_booking_free_title({ name: "Anna Andersson" });

  // Going back sends nothing.
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_free() }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText(title)).toBeTruthy();
  for (const line of [
    m.admin_booking_free_keeps(),
    m.admin_booking_free_email(),
    m.admin_booking_free_no_receipt(),
    m.admin_booking_free_final(),
  ]) {
    expect(within(dialog).getByText(line)).toBeTruthy();
  }
  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_booking_free_keep() }));
  await vi.waitFor(() => {
    expect(screen.queryByText(title)).toBeNull();
  });
  expect(onLetInFree).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_free() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_booking_free_confirm() }));
  await vi.waitFor(() => {
    expect(onLetInFree).toHaveBeenCalledExactlyOnceWith(ANNA.id);
  });
  await vi.waitFor(() => {
    expect(announced).toHaveBeenCalledWith(m.admin_booking_free_toast({ name: "Anna Andersson" }));
  });
  // Nothing was paid, and the payment form around it wasn't sent.
  expect(onMarkPaid).not.toHaveBeenCalled();
  expect(screen.queryByText(m.admin_booking_error_method_missing())).toBeNull();
});

test("letting in a booking paid in the meantime says it was paid; one cancelled says why not", async () => {
  {
    using told = vi.spyOn(toast, "info").mockImplementation(() => "");
    using _view = await renderBooking({
      booking: ANNA,
      filter: NO_FILTER,
      onCancel: cancelling(),
      onLetInFree: vi.fn<LetInFree>().mockResolvedValue({ already: "paid" }),
      onMarkPaid: paying(),
    });
    fireEvent.click(screen.getByRole("button", { name: m.admin_booking_free() }));
    fireEvent.click(await screen.findByRole("button", { name: m.admin_booking_free_confirm() }));
    await vi.waitFor(() => {
      expect(told).toHaveBeenCalledWith(m.admin_booking_free_already_paid());
    });
  }
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: vi.fn<LetInFree>().mockRejectedValue(refusing("BOOKING_CANCELLED")),
    onMarkPaid: paying(),
  });
  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_free() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_booking_free_confirm() }));
  const alert = await screen.findByRole("alert");
  expect(alert.dataset["errorCode"]).toBe("BOOKING_CANCELLED");
});

test('a booking let in for free shows "Gratis", who let her in and when, and no receipt or actions', async () => {
  using _view = await renderBooking({
    booking: {
      ...ANNA,
      letInFree: { at: Date.parse("2027-01-14T09:15:00.000Z"), byName: "Sofie Exempelsson" },
      status: "free",
    },
    filter: NO_FILTER,
    onCancel: cancelling(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });

  const badge = document.querySelector<HTMLElement>("[data-booking] [data-status]");
  expect(badge?.dataset["status"]).toBe("free");
  expect(badge?.textContent).toBe(m.admin_booking_status_free());
  const text = pageText();
  for (const expected of [
    m.admin_bookings_free_at(),
    "14 jan. 2027 10:15",
    m.admin_bookings_free_by({ name: "Sofie Exempelsson" }),
    m.admin_booking_free_amount({ price: priceLabel(1650, "sv") }),
    m.admin_booking_free_no_cancel(),
  ]) {
    expect(text).toContain(expected);
  }
  expect(text).not.toContain(m.admin_booking_status_paid());
  expect(text).not.toContain(m.admin_bookings_receipt());
  for (const name of [
    m.admin_booking_free(),
    m.admin_booking_cancel(),
    m.admin_booking_mark_paid_submit(),
  ]) {
    expect(screen.queryByRole("button", { name })).toBeNull();
  }
  expect(screen.queryByRole("button", { name: /PDF/ })).toBeNull();
});

test("a booking paid in the meantime can't be cancelled, and the question says why", async () => {
  using _view = await renderBooking({
    booking: ANNA,
    filter: NO_FILTER,
    onCancel: vi.fn<Cancel>().mockRejectedValue(refusing("BOOKING_PAID")),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_cancel() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_booking_cancel_confirm() }));

  const alert = await screen.findByRole("alert");
  expect(alert.dataset["errorCode"]).toBe("BOOKING_PAID");
  expect(alert.textContent).toBe(m.admin_booking_error_paid());
});

test("each email of a booking shows where it stands, and one that bounced stands out with Resend's reason", async () => {
  const at = Date.parse("2027-01-12T09:30:04.000Z");
  const reason = "Permanent/General: The email account that you tried to reach does not exist.";
  using _view = await renderBooking({
    booking: openedBooking({
      emails: [
        {
          attempts: 1,
          kind: "confirmation",
          problem: reason,
          status: "bounced",
          statusAt: at,
          to: "anna@example.com",
        },
        {
          attempts: 1,
          kind: "notification",
          problem: null,
          status: "delivered",
          statusAt: at,
          to: "sofie@example.com",
        },
        {
          attempts: 3,
          kind: "receipt",
          problem: "Resend rejected the message (503): internal_server_error: Service unavailable",
          status: "retrying",
          statusAt: at,
          to: "anna@example.com",
        },
      ],
    }),
    filter: NO_FILTER,
    onCancel: vi.fn<Cancel>(),
    onLetInFree: lettingIn(),
    onMarkPaid: paying(),
  });

  const bounced = document.querySelector<HTMLElement>('[data-email="confirmation"]');
  expect(bounced?.getAttribute("data-email-status")).toBe("bounced");
  expect(bounced?.className).toContain("text-destructive");
  expect(bounced?.textContent).toContain(
    m.admin_sent_email_line({
      email: m.admin_sent_email_confirmation(),
      status: m.admin_sent_email_status_bounced(),
    }),
  );
  expect(bounced?.textContent).toContain(reason);
  const delivered = document.querySelector<HTMLElement>('[data-email="notification"]');
  expect(delivered?.className ?? "").not.toContain("text-destructive");
  expect(delivered?.textContent).toContain(
    m.admin_sent_email_line({
      email: m.admin_sent_email_notification({ to: "sofie@example.com" }),
      status: m.admin_sent_email_status_delivered(),
    }),
  );
  // One still being tried says how far along, with why, but isn't a problem yet.
  const retrying = document.querySelector<HTMLElement>('[data-email="receipt"]');
  expect(retrying?.textContent).toContain("Kvitto: försöker igen (3/12)");
  expect(retrying?.textContent).toContain("Service unavailable");
  expect(retrying?.className ?? "").not.toContain("text-destructive");
});
