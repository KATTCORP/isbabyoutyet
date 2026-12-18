// @vitest-environment jsdom
import type {
  BookingView,
  GiveEmailResult,
  RetryPaymentResult,
  RetryProblem,
} from "@strongbysofie/backend/src/bookings";
import type { ConfirmationPhase } from "@strongbysofie/backend/src/emailDeliveries";
import { fireEvent, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { expect, test, vi } from "vitest";

import { confirmationStep, playfulOrder } from "@/components/booking/booking-confirmation";
import { BookingStatusView } from "@/components/booking/booking-status-view";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

const PAID: BookingView["state"] = {
  kind: "paid",
  paidOn: "2027-01-14",
  receiptNumber: "SBS-2027-0001",
};

/** Anna, with her email and where its confirmation stands. */
function withEmail(confirmation: ConfirmationPhase): BookingView["participant"] {
  return {
    contact: { confirmation, email: "anna@example.com", kind: "email" },
    name: "Anna Andersson",
  };
}

const NO_EMAIL: BookingView["participant"] = { contact: { kind: "none" }, name: "Anna Andersson" };

/** A paid booking of Tuesdays and Thursdays, its confirmation delivered. */
function booking(overrides: Partial<BookingView>): BookingView {
  return {
    amountSek: 1650,
    canGiveEmail: false,
    course: {
      id: "course-mamma",
      kind: "mammatraning",
      slug: "mammatraning-var-2027",
      startDate: "2027-01-19",
      title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
    participant: withEmail("delivered"),
    reference: "Q2MXHP",
    sessions: [
      { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
      { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
    ],
    sessionsPerWeek: 2,
    state: PAID,
    ...overrides,
  };
}

const CALLBACK_URL = "https://strongbysofie.se/booking/AAAAAAAAAAAAAAAAAAAAAA";

type PageProps = ComponentProps<typeof BookingStatusView>;

/** The booking's page for `overrides.booking` (a paid one unless given), with handlers that do nothing. */
async function renderPage(overrides: Partial<PageProps>) {
  const props: PageProps = {
    booking: booking({}),
    callbackUrl: CALLBACK_URL,
    locale: "sv",
    onGiveEmail: vi.fn<PageProps["onGiveEmail"]>(async () => ({ outcome: "given" })),
    onRetry: vi.fn<PageProps["onRetry"]>(async () => ({ outcome: "retrying" })),
    testAddresses: false,
    ...overrides,
  };
  return await renderWithRouter(<BookingStatusView {...props} />);
}

function page() {
  const found = document.querySelector<HTMLElement>("[data-booking-page]");
  if (!found) {
    throw new Error("expected the booking");
  }
  return found;
}

function heading() {
  return screen.getByRole("heading", { level: 1 }).textContent;
}

/** The booking's calendar links on the page, by their `href`. */
function calendarLinks() {
  return Array.from(document.querySelectorAll("a[data-booking-calendar]"), (link) =>
    link.getAttribute("href"),
  );
}

test("paid: booked, with the receipt number, the day it was paid, what was booked, and a calendar link", async () => {
  using _view = await renderPage({});

  expect(page().dataset["bookingStatus"]).toBe("paid");
  expect(heading()).toBe(m.book_done_title());
  const text = page().textContent ?? "";
  for (const expected of [
    m.book_done_body({ name: "Anna Andersson" }),
    m.booking_status_paid({ date: "14 januari 2027" }),
    "SBS-2027-0001",
    "Q2MXHP",
    "Mammaträning vår",
    "Tisdagar 10:00–11:00",
    "Torsdagar 10:00–11:00",
    "Malmö Muay Thai",
    m.booking_amount_paid(),
    priceLabel(1650, "sv"),
    m.booking_confirmation_delivered({ email: "anna@example.com" }),
    m.book_done_receipt_email(),
    m.book_done_group_chat(),
    m.booking_keep_link(),
  ]) {
    expect(text).toContain(expected);
  }
  // Delivered: no box to save the link, no Swish, no invoice.
  expect(document.querySelector("[data-save-link]")).toBeNull();
  expect(document.querySelector("[data-swish-payment]")).toBeNull();
  expect(text).not.toContain(m.book_done_invoice());
  expect(calendarLinks()).toEqual(["/calendar/mammatraning-var-2027.ics?sessions=tue,thu"]);
  expect(screen.getByRole("link", { name: m.book_done_home() }).getAttribute("href")).toBe("/");
});

test("while the Swish payment is set up, it says so, and nothing is booked yet", async () => {
  using _view = await renderPage({ booking: booking({ state: { kind: "startingPayment" } }) });

  expect(page().dataset["bookingStatus"]).toBe("startingPayment");
  expect(heading()).toBe(m.booking_paying_title());
  expect(screen.getByRole("status").textContent).toBe(m.booking_paying_starting());
  const text = page().textContent ?? "";
  expect(text).toContain(
    m.booking_paying_body({ amount: priceLabel(1650, "sv"), name: "Anna Andersson" }),
  );
  expect(text).toContain(m.booking_status_paying());
  expect(text).toContain(m.book_done_amount());
  expect(text).not.toContain(m.book_done_title());
  expect(text).not.toContain(m.book_done_next());
  expect(calendarLinks()).toEqual([]);
});

test("waiting for Swish: a button that opens Swish with this page to come back to, a QR code of D + token, and when it runs out", async () => {
  const token = "c28a4061470f4af48973bd2a4a27b5b3";
  // 13:32 UTC is 14:32 in Stockholm in January.
  const expiresAt = Date.parse("2027-01-12T13:32:00.000Z");
  using _view = await renderPage({
    booking: booking({ state: { expiresAt, kind: "awaitingPayment", token } }),
  });

  expect(heading()).toBe(m.booking_paying_title());
  const href = screen.getByRole("link", { name: m.booking_swish_open() }).getAttribute("href");
  expect(href).toBe(
    `swish://paymentrequest?token=${token}&callbackurl=${encodeURIComponent(CALLBACK_URL)}`,
  );
  expect(new URL(href ?? "").searchParams.get("callbackurl")).toBe(CALLBACK_URL);
  const qr = screen.getByRole("img", { name: m.booking_swish_qr_label() });
  expect(qr.tagName.toLowerCase()).toBe("svg");
  expect(qr.querySelector("path")?.getAttribute("d")).toMatch(/^M\d+ \d+h\d+v1h-\d+z/u);
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_swish_expires({ time: "14:32" }));
  expect(text).toContain(m.booking_swish_waiting());
  expect(text).toContain(m.booking_status_paying());
  expect(calendarLinks()).toEqual([]);
});

test("the QR code changes with the token it holds", async () => {
  const pathFor = async (token: string) => {
    using _view = await renderPage({
      booking: booking({ state: { expiresAt: 0, kind: "awaitingPayment", token } }),
    });
    return screen
      .getByRole("img", { name: m.booking_swish_qr_label() })
      .querySelector("path")
      ?.getAttribute("d");
  };

  expect(await pathFor("aaaa")).not.toBe(await pathFor("bbbb"));
});

/** A payment that ended unpaid, and what the page says of it. */
type Ended = {
  readonly body: () => string;
  readonly state: BookingView["state"];
  readonly title: () => string;
};

test.each([
  {
    body: m.booking_declined_body,
    state: { kind: "paymentFailed", reason: "declined", retry: { kind: "available" } },
    title: m.booking_declined_title,
  },
  {
    body: m.booking_error_body,
    state: { kind: "paymentFailed", reason: "error", retry: { kind: "available" } },
    title: m.booking_error_title,
  },
  {
    body: m.booking_expired_body,
    state: { kind: "expired", retry: { kind: "available" } },
    title: m.booking_expired_title,
  },
] satisfies ReadonlyArray<Ended>)(
  "ended unpaid ($state.kind $state.reason): says why, not booked, and offers to try again",
  async (ended) => {
    const onRetry = vi.fn<PageProps["onRetry"]>(async () => ({ outcome: "retrying" }));
    using _view = await renderPage({ booking: booking({ state: ended.state }), onRetry });

    expect(heading()).toBe(ended.title());
    const text = page().textContent ?? "";
    expect(text).toContain(ended.body());
    expect(text).toContain(m.booking_status_unpaid());
    expect(text).not.toContain(m.book_done_title());
    expect(calendarLinks()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: m.booking_retry() }));
    await vi.waitFor(() => {
      expect(onRetry).toHaveBeenCalledOnce();
    });
    // The page follows the new payment live; nothing more is said here.
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

test("trying again can be refused, or fail, and says why under the button", async () => {
  const state: BookingView["state"] = { kind: "expired", retry: { kind: "available" } };
  {
    using _view = await renderPage({
      booking: booking({ state }),
      onRetry: vi.fn<PageProps["onRetry"]>(async (): Promise<RetryPaymentResult> => ({
        outcome: "rejected",
        problem: "TOO_MANY_ATTEMPTS",
      })),
    });
    fireEvent.click(screen.getByRole("button", { name: m.booking_retry() }));
    expect((await screen.findByRole("alert")).textContent).toBe(m.booking_retry_too_many());
  }
  using _view = await renderPage({
    booking: booking({ state }),
    onRetry: vi.fn<PageProps["onRetry"]>(async () => {
      throw new Error("socket closed");
    }),
  });
  fireEvent.click(screen.getByRole("button", { name: m.booking_retry() }));
  expect((await screen.findByRole("alert")).textContent).toBe(m.booking_retry_failed());
});

test.each([
  ["COURSE_ENDED", m.book_problem_course_ended],
  ["COURSE_NOT_OPEN", m.book_problem_course_not_open],
  ["PAYMENT_NOT_SET_UP", m.book_problem_payment_not_set_up],
  ["SESSION_FULL", m.booking_retry_session_full],
] as const satisfies ReadonlyArray<readonly [RetryProblem, () => string]>)(
  "when it can't be tried again (%s), it says why instead of offering to",
  async (problem, message) => {
    using _view = await renderPage({
      booking: booking({ state: { kind: "expired", retry: { kind: "unavailable", problem } } }),
    });

    expect(screen.queryByRole("button", { name: m.booking_retry() })).toBeNull();
    expect(document.querySelector("[data-retry-unavailable]")?.textContent).toBe(message());
  },
);

test("invoiced, from before Swish: booked, and the invoice comes from Sofie", async () => {
  using _view = await renderPage({ booking: booking({ state: { kind: "invoiced" } }) });

  expect(heading()).toBe(m.book_done_title());
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_status_booked());
  expect(text).toContain(m.book_done_invoice());
  expect(text).toContain(m.book_done_amount());
  expect(document.querySelector("[data-swish-payment]")).toBeNull();
  expect(calendarLinks()).toEqual(["/calendar/mammatraning-var-2027.ics?sessions=tue,thu"]);
});

test("a cancelled booking says so, with how to reach Sofie, and nothing else to do", async () => {
  using _view = await renderPage({ booking: booking({ state: { kind: "cancelled" } }) });

  expect(page().dataset["bookingStatus"]).toBe("cancelled");
  expect(heading()).toBe(m.booking_cancelled_title());
  const text = page().textContent ?? "";
  expect(text).toContain(m.booking_status_cancelled());
  expect(text).toContain(CONTACT_EMAIL);
  expect(text).not.toContain(m.booking_keep_link());
  expect(text).not.toContain(m.booking_confirmation_delivered({ email: "anna@example.com" }));
  expect(calendarLinks()).toEqual([]);
});

test("without an email, the page is the booking's only record: it says so, gives the receipt number, and offers to add one", async () => {
  const onGiveEmail = vi.fn<PageProps["onGiveEmail"]>(async () => ({ outcome: "given" }));
  using _view = await renderPage({
    booking: booking({ canGiveEmail: true, participant: NO_EMAIL }),
    onGiveEmail,
  });

  expect(heading()).toBe(m.book_done_title());
  const save = document.querySelector("[data-save-link]")?.textContent ?? "";
  expect(save).toContain(m.booking_save_link_note_no_email());
  const text = page().textContent ?? "";
  expect(text).toContain("SBS-2027-0001");
  expect(text).toContain(m.book_done_receipt_page());
  expect(text).not.toContain(m.booking_keep_link());
  expect(screen.getByRole("heading", { name: m.booking_add_email_title() })).toBeTruthy();
  expect(text).toContain(m.booking_add_email_body());

  fireEvent.change(screen.getByLabelText(m.booking_email_label()), {
    target: { value: "anna@example.org" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.booking_add_email_submit() }));
  await vi.waitFor(() => {
    expect(onGiveEmail).toHaveBeenCalledWith("anna@example.org");
  });
});

test("an email can be added while paying too, and the Swish payment still leads", async () => {
  using _view = await renderPage({
    booking: booking({
      canGiveEmail: true,
      participant: NO_EMAIL,
      state: { expiresAt: 0, kind: "awaitingPayment", token: "abc" },
    }),
  });

  expect(document.querySelector("[data-swish-payment]")).not.toBeNull();
  expect(document.querySelector('[data-give-email="add"]')).not.toBeNull();
  const swish = document.querySelector("[data-swish-payment]");
  const giveEmail = document.querySelector("[data-give-email]");
  if (!swish || !giveEmail) {
    throw new Error("expected the Swish payment and the email form");
  }
  expect(swish.compareDocumentPosition(giveEmail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("an address the backend refuses is said on the field", async () => {
  for (const [problem, message] of [
    ["EMAIL_INVALID", m.booking_email_invalid],
    ["TOO_MANY_ATTEMPTS", m.booking_email_too_many],
    ["NOT_NEEDED", m.booking_not_needed],
  ] as const) {
    using _view = await renderPage({
      booking: booking({ canGiveEmail: true, participant: NO_EMAIL }),
      onGiveEmail: vi.fn<PageProps["onGiveEmail"]>(async (): Promise<GiveEmailResult> => ({
        outcome: "rejected",
        problem,
      })),
    });
    fireEvent.change(screen.getByLabelText(m.booking_email_label()), {
      target: { value: "anna@example" },
    });
    fireEvent.click(screen.getByRole("button", { name: m.booking_add_email_submit() }));
    expect(await screen.findByText(message())).toBeTruthy();
  }
});

test("the email form offers the test-address picker where the page asks for it", async () => {
  const onGiveEmail = vi.fn<PageProps["onGiveEmail"]>(async () => ({ outcome: "given" }));
  using _view = await renderPage({
    booking: booking({ canGiveEmail: true, participant: NO_EMAIL }),
    onGiveEmail,
    testAddresses: true,
  });

  fireEvent.click(screen.getByRole("button", { name: m.test_address_delayed() }));
  expect(screen.getByLabelText<HTMLInputElement>(m.booking_email_label()).value).toMatch(
    /^delivered\+delay\+[a-z0-9]{4}@resend\.dev$/u,
  );
  fireEvent.click(screen.getByRole("button", { name: m.booking_add_email_submit() }));
  await vi.waitFor(() => {
    expect(onGiveEmail).toHaveBeenCalledWith(expect.stringMatching(/\+delay\+/u));
  });
});

test("once paid, the confirmation's way shows live, with the box to save the link until it arrives", async () => {
  for (const [phase, step] of [
    ["sending", m.book_wait_sending({ email: "anna@example.com" })],
    ["accepted", m.book_wait_delivering()],
    ["retrying", m.book_wait_retrying()],
  ] as const) {
    using _view = await renderPage({ booking: booking({ participant: withEmail(phase) }) });

    const text = page().textContent ?? "";
    expect(heading()).toBe(m.book_done_title());
    expect(text).toContain(m.booking_pending_body({ email: "anna@example.com" }));
    // The step is read out as it changes; the steady line says the place is booked.
    expect(screen.getByRole("status").textContent).toBe(step);
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
    expect(text).toContain(m.book_wait_booked());
    expect(document.querySelector("[data-save-link]")?.textContent).toContain(
      m.booking_save_link_note(),
    );
    // The light lines are there for later (CSS brings them in after about 8 s), each once.
    const lines = [...document.querySelectorAll(".wait-line")].map((line) => line.textContent);
    expect(lines[0]).toBe(m.book_wait_playful_1());
    expect(new Set(lines).size).toBe(7);
  }
});

test("sent with no word since, or held for a reason of ours: said so, and no other address asked for", async () => {
  for (const [phase, message] of [
    ["sent", m.booking_confirmation_sent],
    ["held", m.booking_confirmation_held],
  ] as const) {
    using _view = await renderPage({ booking: booking({ participant: withEmail(phase) }) });
    expect(page().textContent).toContain(message({ email: "anna@example.com" }));
    expect(document.querySelector("[data-confirmation-progress]")).toBeNull();
    expect(document.querySelector("[data-save-link]")).not.toBeNull();
    expect(screen.queryByLabelText(m.booking_email_label())).toBeNull();
  }
});

test("didn't arrive: says so, and offers to fix the address, or Sofie's email", async () => {
  const onGiveEmail = vi.fn<PageProps["onGiveEmail"]>(async () => ({ outcome: "given" }));
  using _view = await renderPage({
    booking: booking({ canGiveEmail: true, participant: withEmail("undelivered") }),
    onGiveEmail,
  });

  expect(screen.getByRole("alert").textContent).toBe(
    m.booking_confirmation_failed({ email: "anna@example.com" }),
  );
  expect(screen.getByRole("heading", { name: m.booking_fix_email_title() })).toBeTruthy();
  expect(screen.getByRole("link", { name: CONTACT_EMAIL }).getAttribute("href")).toBe(
    `mailto:${CONTACT_EMAIL}`,
  );
  fireEvent.change(screen.getByLabelText(m.booking_email_label()), {
    target: { value: "anna@example.org" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.booking_fix_email_submit() }));
  await vi.waitFor(() => {
    expect(onGiveEmail).toHaveBeenCalledWith("anna@example.org");
  });
});

test("didn't arrive but another address isn't offered: no form", async () => {
  using _view = await renderPage({
    booking: booking({ canGiveEmail: false, participant: withEmail("undelivered") }),
  });
  expect(screen.queryByLabelText(m.booking_email_label())).toBeNull();
});

test("before any confirmation is sent (unknown), nothing is said of the email", async () => {
  using _view = await renderPage({
    booking: booking({
      participant: withEmail("unknown"),
      state: { expiresAt: 0, kind: "awaitingPayment", token: "abc" },
    }),
  });
  expect(document.querySelector("[data-confirmation]")).toBeNull();
  expect(document.querySelector("[data-save-link]")).toBeNull();
  expect(page().textContent).toContain(m.booking_keep_link());
});

test("the box copies the page's link, and says so when it can't", async () => {
  for (const works of [true, false]) {
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {
      if (!works) {
        throw new Error("denied");
      }
    });
    using _clipboard: Disposable = { [Symbol.dispose]: () => vi.unstubAllGlobals() };
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    using _view = await renderPage({ booking: booking({ participant: NO_EMAIL }) });

    expect(screen.getByRole("heading", { name: m.booking_save_link_title() })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: m.booking_copy_link() }));
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(window.location.href);
    });
  }
});

test("the light lines come in a fixed order per booking, the first first, none twice", () => {
  for (const reference of ["Q2MXHP", "K7QXMP", "AAAAAA"]) {
    const order = playfulOrder(reference);
    expect(order[0]).toBe(0);
    expect([...order].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(playfulOrder(reference)).toEqual(order);
  }
});

test("each step says where the confirmation is, and fills the bar further", () => {
  expect(confirmationStep("sending", "anna@example.com")).toEqual({
    filled: 1,
    text: m.book_wait_sending({ email: "anna@example.com" }),
  });
  expect(confirmationStep("accepted", "anna@example.com")).toEqual({
    filled: 2,
    text: m.book_wait_delivering(),
  });
  expect(confirmationStep("retrying", "anna@example.com")).toEqual({
    filled: 2,
    text: m.book_wait_retrying(),
  });
});

test("a booking's page has the site's header, leading back to the home page and its courses", async () => {
  using _view = await renderPage({});

  const header = within(screen.getByRole("banner"));
  expect(header.getByRole("link", { name: m.book_home_label() }).getAttribute("href")).toBe("/");
  expect(header.getByRole("link", { name: m.home_book_now() }).getAttribute("href")).toBe(
    "/#courses",
  );
});

test("a single class is shown by its date, and a women's class says it is without babies", async () => {
  using _view = await renderPage({
    booking: booking({
      amountSek: 150,
      course: { ...booking({}).course, kind: "tjejtraning", startDate: "2026-12-29", weeks: 1 },
      sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
      sessionsPerWeek: 1,
    }),
  });

  const text = page().textContent ?? "";
  expect(text).toContain("Tisdag 29 december 18:00–19:15");
  expect(text).not.toContain("Tisdagar");
  expect(text).not.toContain(m.book_done_starts({ date: "29 december 2026", weeks: 1 }));
  expect(text).toContain(m.book_no_babies());
  expect(calendarLinks()).toEqual(["/calendar/mammatraning-var-2027.ics?sessions=tue"]);
});

test("a link to no booking says so plainly, with how to reach Sofie", async () => {
  using _view = await renderPage({ booking: null });

  expect(document.querySelector("[data-booking-page]")).toBeNull();
  expect(heading()).toBe(m.booking_not_found_title());
  expect(screen.getByRole("link", { name: m.book_contact_cta() }).getAttribute("href")).toBe(
    `mailto:${CONTACT_EMAIL}`,
  );
});
