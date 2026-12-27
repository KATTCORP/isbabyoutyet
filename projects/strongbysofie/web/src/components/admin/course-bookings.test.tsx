// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { useRouterState } from "@tanstack/react-router";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";
import { toast } from "sonner";

import type { BookingActions } from "@/components/admin/booking-actions";
import type { OnDownloadReceipts } from "@/components/admin/download-receipts-button";
import { CourseBookingsView } from "@/components/admin/course-bookings-view";
import type { BookingsCourse } from "@/components/admin/course-bookings-view";
import type { AdminBooking } from "@/lib/admin-bookings";
import type { BookingAdminErrorCode } from "@/lib/admin-errors";
import type { TextFile } from "@/lib/download-file";
import { m } from "@/paraglide/messages";
import { adminBooking, bookingId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

const COURSE: BookingsCourse = {
  _id: "course-mamma",
  sessions: [
    { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
    { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
  ],
  slug: "mammatraning-var-2027",
  startDate: "2027-01-19",
  title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
  weeks: 6,
};

const ANNA = adminBooking({});
const BEA_PAID = adminBooking({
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
  },
  paymentMethod: "swish",
  receiptNumber: "2027-001",
  reference: "AB2222",
  sessionIds: ["thu"],
  status: "paid",
});
const CIA_CANCELLED = adminBooking({
  id: bookingId("booking-cia"),
  participant: { ...ANNA.participant, name: "Cia Ceder" },
  reference: "SBSCIAC2222",
  status: "cancelled",
});

type MarkPaid = BookingActions["onMarkPaid"];
type Cancel = BookingActions["onCancel"];

async function renderBookings(opts: {
  bookings: ReadonlyArray<AdminBooking>;
  onCancel: Cancel;
  onMarkPaid: MarkPaid;
}) {
  const onDownload = vi.fn<(file: TextFile) => void>();
  const onDownloadReceipts = vi.fn<OnDownloadReceipts>().mockResolvedValue(undefined);
  const view = await renderWithRouter(
    <CourseBookingsView
      actions={{
        onCancel: opts.onCancel,
        onMarkPaid: opts.onMarkPaid,
        receiptCounters: [
          { next: 74, year: 2026 },
          { next: 2, year: 2027 },
        ],
        today: "2027-01-15",
      }}
      bookings={opts.bookings}
      course={COURSE}
      locale="sv"
      onDownload={onDownload}
      onDownloadReceipts={onDownloadReceipts}
    />,
  );
  return Object.assign(view, { onDownload, onDownloadReceipts });
}

function paying() {
  return vi.fn<MarkPaid>().mockResolvedValue({ alreadyPaid: false, receiptNumber: "2027-002" });
}

function refusing(code: BookingAdminErrorCode) {
  return new ConvexError({ code });
}

function cancelling() {
  return vi.fn<Cancel>().mockResolvedValue(undefined);
}

function card(reference: string) {
  const found = document.querySelector<HTMLElement>(`[data-booking="${reference}"]`);
  if (!found) {
    throw new Error(`expected the booking ${reference}`);
  }
  return within(found);
}

test("a booking shows everything Sofie needs, and can be linked to by its reference", async () => {
  using _view = await renderBookings({
    bookings: [ANNA, BEA_PAID],
    onCancel: cancelling(),
    onMarkPaid: paying(),
  });

  const anna = document.querySelector<HTMLElement>("#NA2222")?.textContent ?? "";
  for (const expected of [
    "Anna Andersson",
    m.admin_booking_status_booked(),
    "anna@example.com",
    "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
    "NA2222",
    "4 månader",
    "@anna.tranar",
    m.admin_bookings_health(),
    "Lite ont i axeln",
  ]) {
    expect(anna).toContain(expected);
  }
  const bea = document.querySelector<HTMLElement>("#AB2222")?.textContent ?? "";
  for (const expected of [
    m.admin_booking_status_paid(),
    "2027-001",
    "14 januari 2027",
    m.admin_payment_swish(),
    "Torsdagar 10:00–11:00",
  ]) {
    expect(bea).toContain(expected);
  }
  // Nothing written under health, and no baby age given: neither is shown.
  expect(bea).not.toContain(m.admin_bookings_health());
  expect(bea).not.toContain(m.admin_bookings_baby_age());
  expect(
    screen.getByText(m.admin_bookings_counts({ booked: 1, cancelled: 0, paid: 1 })),
  ).toBeTruthy();
});

test("marking as paid sends the booking, today's date and bankgiro unless changed, and says the receipt number", async () => {
  const onMarkPaid = paying();
  using announced = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderBookings({ bookings: [ANNA], onCancel: cancelling(), onMarkPaid });

  const anna = card("NA2222");
  expect(anna.getByLabelText<HTMLInputElement>(m.admin_booking_paid_on()).value).toBe("2027-01-15");
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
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

  fireEvent.change(anna.getByLabelText(m.admin_booking_paid_on()), {
    target: { value: "2027-01-13" },
  });
  fireEvent.change(anna.getByLabelText(m.admin_booking_method()), { target: { value: "swish" } });
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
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
  using _view = await renderBookings({ bookings: [ANNA], onCancel: cancelling(), onMarkPaid });

  const anna = card("NA2222");
  const sequence = anna.getByLabelText<HTMLInputElement>(m.admin_booking_receipt_number());
  expect(anna.getByText("2027-")).toBeTruthy();
  expect(sequence.value).toBe("002");
  expect(anna.getByText(m.admin_booking_receipt_number_full({ number: "2027-002" }))).toBeTruthy();
  fireEvent.change(anna.getByLabelText(m.admin_booking_paid_on()), {
    target: { value: "2026-12-30" },
  });
  expect(anna.getByText("2026-")).toBeTruthy();
  expect(sequence.value).toBe("074");
  expect(anna.getByText(m.admin_booking_receipt_number_full({ number: "2026-074" }))).toBeTruthy();

  // As typed while she types, with the full number live, padded as issued once she leaves it.
  fireEvent.change(sequence, { target: { value: "79" } });
  expect(sequence.value).toBe("79");
  expect(anna.getByText(m.admin_booking_receipt_number_full({ number: "2026-079" }))).toBeTruthy();
  fireEvent.blur(sequence);
  expect(sequence.value).toBe("079");
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect(
    await anna.findByText(m.admin_booking_error_receipt_taken({ number: "2026-079" })),
  ).toBeTruthy();
  expect(onMarkPaid.mock.calls[0]?.[0]).toMatchObject({
    paidOn: "2026-12-30",
    receiptSequence: 79,
  });

  fireEvent.change(sequence, { target: { value: "x" } });
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect(await anna.findByText(m.admin_booking_error_receipt_invalid())).toBeTruthy();
  expect(onMarkPaid).toHaveBeenCalledOnce();
});

/**
 * The course's bookings with `receiptCounters` live, as the page's query
 * has them: each receipt issued moves the year's next on, through the
 * router's hash (a store the view re-renders from).
 */
function LiveBookings(props: { bookings: ReadonlyArray<AdminBooking>; onMarkPaid: MarkPaid }) {
  const next = useRouterState({ select: (state) => Number(state.location.hash || "74") });
  return (
    <CourseBookingsView
      actions={{
        onCancel: cancelling(),
        onMarkPaid: props.onMarkPaid,
        receiptCounters: [{ next, year: 2027 }],
        today: "2027-01-15",
      }}
      bookings={props.bookings}
      course={COURSE}
      locale="sv"
      onDownload={vi.fn<(file: TextFile) => void>()}
      onDownloadReceipts={vi.fn<OnDownloadReceipts>()}
    />
  );
}

test("after one booking is paid, the next shows the number after and lets the backend take it", async () => {
  const bea = adminBooking({ id: bookingId("booking-bea"), reference: "AB2222" });
  const issued: Array<string> = [];
  const onMarkPaid = vi.fn<MarkPaid>(async (args) => {
    const number = `2027-${String(74 + issued.length).padStart(3, "0")}`;
    issued.push(number);
    await view.router.navigate({ hash: String(74 + issued.length), to: "/" });
    expect(args.receiptSequence).toBeNull();
    return { alreadyPaid: false, receiptNumber: number };
  });
  using view = await renderWithRouter(
    <LiveBookings bookings={[ANNA, bea]} onMarkPaid={onMarkPaid} />,
  );

  const sequenceOf = (reference: string) =>
    card(reference).getByLabelText<HTMLInputElement>(m.admin_booking_receipt_number());
  expect(sequenceOf("NA2222").value).toBe("074");
  expect(sequenceOf("AB2222").value).toBe("074");

  fireEvent.click(card("NA2222").getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  await vi.waitFor(() => {
    expect(sequenceOf("AB2222").value).toBe("075");
  });
  fireEvent.click(card("AB2222").getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  await vi.waitFor(() => {
    expect(onMarkPaid).toHaveBeenCalledTimes(2);
  });
  expect(issued).toEqual(["2027-074", "2027-075"]);
});

test("a payment can't be dated in the future, and nothing is sent", async () => {
  const onMarkPaid = paying();
  using _view = await renderBookings({ bookings: [ANNA], onCancel: cancelling(), onMarkPaid });

  const anna = card("NA2222");
  fireEvent.change(anna.getByLabelText(m.admin_booking_paid_on()), {
    target: { value: "2027-01-16" },
  });
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));

  expect(await anna.findByText(m.admin_booking_error_paid_on())).toBeTruthy();
  expect(onMarkPaid).not.toHaveBeenCalled();
});

test("missing seller details stop the receipt, say so and link to the settings", async () => {
  using _view = await renderBookings({
    bookings: [ANNA],
    onCancel: cancelling(),
    onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(refusing("SELLER_MISSING")),
  });

  const anna = card("NA2222");
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));

  const alert = await anna.findByRole("alert");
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
  using _view = await renderBookings({
    bookings: [ANNA],
    onCancel: cancelling(),
    onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(refusing(code)),
  });

  const anna = card("NA2222");
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));

  const alert = await anna.findByRole("alert");
  expect(alert.dataset["errorCode"]).toBe(code);
  expect(alert.textContent).toBe(message());
});

test("a date the backend refuses lands on the date, and any other failure says to try again", async () => {
  {
    using _view = await renderBookings({
      bookings: [ANNA],
      onCancel: cancelling(),
      onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(refusing("PAID_ON_INVALID")),
    });
    const anna = card("NA2222");
    fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
    await vi.waitFor(() => {
      expect(anna.getByLabelText(m.admin_booking_paid_on()).getAttribute("aria-invalid")).toBe(
        "true",
      );
    });
    expect(anna.queryByRole("alert")).toBeNull();
  }
  using _view = await renderBookings({
    bookings: [ANNA],
    onCancel: cancelling(),
    onMarkPaid: vi.fn<MarkPaid>().mockRejectedValue(new Error("socket closed")),
  });
  const anna = card("NA2222");
  fireEvent.click(anna.getByRole("button", { name: m.admin_booking_mark_paid_submit() }));
  expect((await anna.findByRole("alert")).textContent).toBe(m.admin_booking_error_unknown());
});

test("cancelling asks first, then cancels that booking", async () => {
  const onCancel = cancelling();
  using _view = await renderBookings({ bookings: [ANNA], onCancel, onMarkPaid: paying() });

  fireEvent.click(card("NA2222").getByRole("button", { name: m.admin_booking_cancel() }));
  expect(
    await screen.findByText(m.admin_booking_cancel_title({ name: "Anna Andersson" })),
  ).toBeTruthy();
  expect(onCancel).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: m.admin_booking_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(onCancel).toHaveBeenCalledExactlyOnceWith(ANNA.id);
  });
});

test("a booking paid in the meantime can't be cancelled, and the question says why", async () => {
  using _view = await renderBookings({
    bookings: [ANNA],
    onCancel: vi.fn<Cancel>().mockRejectedValue(refusing("BOOKING_PAID")),
    onMarkPaid: paying(),
  });

  fireEvent.click(card("NA2222").getByRole("button", { name: m.admin_booking_cancel() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_booking_cancel_confirm() }));

  const alert = await screen.findByRole("alert");
  expect(alert.dataset["errorCode"]).toBe("BOOKING_PAID");
  expect(alert.textContent).toBe(m.admin_booking_error_paid());
});

test("a paid booking offers neither action and says why it can't be cancelled; a cancelled one offers none", async () => {
  using _view = await renderBookings({
    bookings: [BEA_PAID, CIA_CANCELLED],
    onCancel: cancelling(),
    onMarkPaid: paying(),
  });

  expect(screen.queryByRole("button", { name: m.admin_booking_cancel() })).toBeNull();
  expect(screen.queryByRole("button", { name: m.admin_booking_mark_paid_submit() })).toBeNull();
  expect(card("AB2222").getByText(m.admin_booking_paid_no_cancel())).toBeTruthy();
  expect(card("SBSCIAC2222").queryByText(m.admin_booking_paid_no_cancel())).toBeNull();
});

test("the list downloads as a CSV file named after the course, one row per booking", async () => {
  const view = await renderBookings({
    bookings: [ANNA, BEA_PAID],
    onCancel: cancelling(),
    onMarkPaid: paying(),
  });
  using _view = view;

  fireEvent.click(screen.getByRole("button", { name: m.admin_bookings_download_csv() }));

  const file = view.onDownload.mock.calls[0]?.[0];
  expect(file?.filename).toBe("bokningar-mammatraning-var-2027.csv");
  expect(file?.mimeType).toBe("text/csv;charset=utf-8");
  const [, anna, bea, end] = (file?.text ?? "").slice(1).split("\r\n");
  expect(anna).toContain("Anna Andersson;Anna;Andersson;anna@example.com;Tisdagar");
  expect(anna).toContain("Tisdagar 10:00–11:00, Torsdagar 10:00–11:00;1650;NA2222");
  expect(bea).toContain("2027-001;2027-01-14;Mammaträning vår");
  expect(end).toBe("");
});

test("a course nobody has booked says so, and leads to its booking page", async () => {
  using _view = await renderBookings({
    bookings: [],
    onCancel: cancelling(),
    onMarkPaid: paying(),
  });

  expect(document.querySelector("[data-empty-state]")).not.toBeNull();
  expect(screen.queryByRole("button", { name: m.admin_bookings_download_csv() })).toBeNull();
  expect(
    screen.getByRole("link", { name: m.admin_bookings_open_form() }).getAttribute("href"),
  ).toBe("/book/mammatraning-var-2027");
});

test("each email of a booking shows where it stands, and one that bounced stands out with Resend's reason", async () => {
  const at = Date.parse("2027-01-12T09:30:04.000Z");
  const reason = "Permanent/General: The email account that you tried to reach does not exist.";
  using _view = await renderBookings({
    bookings: [
      adminBooking({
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
            problem:
              "Resend rejected the message (503): internal_server_error: Service unavailable",
            status: "retrying",
            statusAt: at,
            to: "anna@example.com",
          },
        ],
      }),
      { ...BEA_PAID, emails: [] },
    ],
    onCancel: vi.fn<Cancel>(),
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
  // A booking from before emails were recorded says so.
  const bea = document.querySelector<HTMLElement>('[data-booking="AB2222"]');
  expect(bea?.textContent).toContain(m.admin_bookings_emails_none());
});

test("a paid booking's card downloads its receipt, busy until it is there; the page downloads them all", async () => {
  using view = await renderBookings({
    bookings: [ANNA, BEA_PAID, CIA_CANCELLED],
    onCancel: cancelling(),
    onMarkPaid: paying(),
  });
  const saved = Promise.withResolvers<void>();
  view.onDownloadReceipts.mockReturnValueOnce(saved.promise);

  for (const reference of ["NA2222", "SBSCIAC2222"]) {
    expect(card(reference).queryByRole("button", { name: m.admin_receipt_download() })).toBeNull();
  }
  const button = card("AB2222").getByRole<HTMLButtonElement>("button", {
    name: m.admin_receipt_download(),
  });
  fireEvent.click(button);
  await vi.waitFor(() => {
    expect(button.disabled).toBe(true);
  });
  expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({ bookingId: BEA_PAID.id, kind: "pdf" });
  saved.resolve();
  await vi.waitFor(() => {
    expect(button.disabled).toBe(false);
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_receipts_download_one() }));
  expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({
    bookingIds: [BEA_PAID.id],
    courseSlug: "mammatraning-var-2027",
    kind: "zip",
  });
});
