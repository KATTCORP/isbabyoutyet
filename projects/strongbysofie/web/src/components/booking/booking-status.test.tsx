// @vitest-environment jsdom
import type { BookingView, ConfirmationEmailChange } from "@strongbysofie/backend/src/bookings";
import { swishLink } from "@strongbysofie/backend/src/payment";
import { useRouterState } from "@tanstack/react-router";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { StrictMode } from "react";
import { Toaster, toast } from "sonner";
import type { ToastT } from "sonner";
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
  let shown = first;
  // Any change of address has the router render this anew, with what is live by then.
  function Live() {
    useRouterState({ select: (state) => state.location.href });
    return shown;
  }
  let shows = 0;
  const view = await renderWithRouter(<Live />);
  const live: LivePage = {
    show: async (next) => {
      shown = next;
      shows += 1;
      await act(async () => {
        await view.router.navigate({
          hash: String(shows),
          ignoreBlocker: true,
          replace: true,
          state: true,
          to: ".",
        });
      });
    },
  };
  return Object.assign(view, live);
}

type FailureToast = Pick<
  ToastT,
  "closeButton" | "description" | "dismissible" | "duration" | "title"
> & { readonly hasAction: boolean };

/** The toast that the confirmation didn't arrive; `null` when there is none. */
function failureToast(): FailureToast | null {
  const shown = toast
    .getToasts()
    .find((candidate) => "type" in candidate && candidate.type === "error");
  if (!shown || !("title" in shown)) {
    return null;
  }
  return {
    closeButton: shown.closeButton,
    description: shown.description,
    dismissible: shown.dismissible,
    duration: shown.duration,
    hasAction: shown.action !== undefined,
    title: shown.title,
  };
}

const PHASES = [
  "sending",
  "accepted",
  "retrying",
  "sent",
  "delivered",
  "undelivered",
  "held",
  "unknown",
] as const satisfies ReadonlyArray<BookingView["confirmation"]>;

/** The email's row among the booking's facts. */
function emailRow() {
  const row = document.querySelector<HTMLElement>("[data-confirmation]");
  if (!row) {
    throw new Error("expected the email's row");
  }
  return row;
}

/** What shows in the row: without the words laid out unseen to keep its height. */
function rowText() {
  const copy = document.createElement("div");
  copy.innerHTML = emailRow().innerHTML;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return copy.textContent;
}

const ANNA = "anna@example.com";

test("one page in every phase, booked from the start: only the email's row changes, and it keeps its room", async () => {
  const rest: Array<string> = [];
  const room: Array<string> = [];
  for (const phase of PHASES) {
    using _view = await renderWithRouter(<StrictMode>{pageAt(phase, ANNA)}</StrictMode>);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.book_done_title());
    expect(page().textContent).toContain(m.booking_status_booked());
    expect(rowText()).toContain(ANNA);
    expect(emailRow().previousElementSibling?.textContent).toBe(m.booking_email_label());
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
    // The same words laid out unseen, and one indicator of one size.
    room.push(
      Array.from(emailRow().querySelectorAll(".invisible"), (words) => words.outerHTML).join(""),
    );
    expect(emailRow().querySelectorAll(":scope > .size-4")).toHaveLength(1);
    emailRow().remove();
    rest.push(page().textContent);
  }
  expect(new Set(rest).size).toBe(1);
  expect(new Set(room).size).toBe(1);
  expect(room[0]).toContain(m.booking_fix_email_action());
});

test("the row spins only while it is on its way", async () => {
  for (const [phase, words, spins] of [
    ["sending", m.booking_email_sending(), true],
    ["accepted", m.booking_email_sending(), true],
    ["retrying", m.booking_email_retrying(), true],
    ["delivered", m.booking_email_delivered(), false],
    ["sent", m.booking_email_sent(), false],
    ["held", m.booking_email_held(), false],
  ] as const) {
    using _view = await renderWithRouter(pageAt(phase, ANNA));
    expect(screen.getByRole("status").textContent).toBe(words);
    expect(emailRow().querySelector('[data-slot="spinner"]') !== null).toBe(spins);
    expect(failureToast()).toBeNull();
    expect(screen.queryByRole("button", { name: m.booking_fix_email_action() })).toBeNull();
  }
});

test("a booking from before confirmations were followed has only its address", async () => {
  using _view = await renderWithRouter(pageAt("unknown", ANNA));
  expect(rowText()).toBe(ANNA);
});

test("the failure's toast shows once, stays through a re-render, and goes when paid or left", async () => {
  {
    using live = await renderLive(<StrictMode>{pageAt("accepted", ANNA)}</StrictMode>);
    await live.show(<StrictMode>{pageAt("undelivered", ANNA)}</StrictMode>);
    await live.show(<StrictMode>{pageAt("undelivered", ANNA)}</StrictMode>);
    await vi.waitFor(() => {
      expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    });
    await live.show(
      <BookingStatusView
        booking={booking({ confirmation: "undelivered", paidOn: "2027-01-14", status: "paid" })}
        locale="sv"
        onChangeEmail={noChange}
        testAddresses={false}
      />,
    );
    expect(failureToast()).toBeNull();
    // Paid: the facts have no email to follow.
    expect(document.querySelector("[data-confirmation]")).toBeNull();
    await live.show(pageAt("undelivered", ANNA));
    expect(failureToast()).not.toBeNull();
    await act(async () => {
      await live.leave();
    });
    expect(failureToast()).toBeNull();
  }
});

test("the failure's toast can't be closed: no button, no swipe, no Escape", async () => {
  using _view = await renderWithRouter(pageAt("undelivered", ANNA));
  const shown = await vi.waitFor(() => {
    const found = document.querySelector<HTMLElement>("[data-sonner-toast]");
    if (!found) {
      throw new Error("expected the toast");
    }
    return found;
  });
  expect(shown.querySelector("[data-close-button]")).toBeNull();
  fireEvent.keyDown(shown, { code: "Escape", key: "Escape" });
  shown.setPointerCapture = () => {};
  fireEvent.pointerDown(shown, { clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerMove(shown, { clientX: 10, clientY: 300, pointerId: 1 });
  fireEvent.pointerUp(shown, { clientX: 10, clientY: 300, pointerId: 1 });
  expect(shown.dataset["removed"]).toBe("false");
  expect(failureToast()).not.toBeNull();
});

test("didn't arrive: a toast that stays and the email's row, on load too, each opening the dialog", async () => {
  using _view = await renderWithRouter(pageAt("undelivered", ANNA));
  expect(failureToast()).toEqual({
    closeButton: false,
    description: ANNA,
    dismissible: false,
    duration: Number.POSITIVE_INFINITY,
    hasAction: true,
    title: m.booking_confirmation_failed(),
  });
  expect(rowText()).toContain(m.booking_email_undelivered());
  // The toast is what is read out, not the row too.
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("");

  const onPage = within(page()).getByRole("button", { name: m.booking_fix_email_action() });
  const toastButton = () =>
    vi.waitFor(() => {
      const found = document.querySelector<HTMLElement>(
        '[data-sonner-toast][data-removed="false"] [data-action]',
      );
      if (!found) {
        throw new Error("expected the toast's button");
      }
      return found;
    });
  for (const opener of [await toastButton(), onPage]) {
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(`${m.booking_fix_email_lead()} ${ANNA}`);
    expect(within(dialog).getByRole("link", { name: CONTACT_EMAIL }).getAttribute("href")).toBe(
      `mailto:${CONTACT_EMAIL}`,
    );
    // Never over the form, nor taking its focus back.
    expect(failureToast()).toBeNull();
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    {
      using animations = heldAnimations();
      fireEvent.click(within(dialog).getByRole("button", { name: m.close_label() }));
      expect(dialog.hasAttribute("data-closed")).toBe(true);
      // Not over the dialog on its way out; back once it is gone.
      expect(failureToast()).toBeNull();
      await act(async () => {
        animations.finish();
      });
      await vi.waitFor(() => {
        expect(dialog.isConnected).toBe(false);
      });
    }
    await vi.waitFor(() => {
      expect(failureToast()).toMatchObject({ description: ANNA });
    });
    expect(rowText()).toContain(m.booking_email_undelivered());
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

test("saved: the dialog keeps what it showed, still sending, until it is gone, while the page has moved on", async () => {
  using live = await renderLive(pageAt("undelivered", ANNA));
  fireEvent.click(within(page()).getByRole("button", { name: m.booking_fix_email_action() }));
  const dialog = await screen.findByRole("dialog");
  const field = within(dialog).getByLabelText<HTMLInputElement>(m.booking_fix_email_label());
  // The address that failed is there to correct.
  expect(field.value).toBe(ANNA);
  fireEvent.change(field, { target: { value: "anna@example.org" } });

  using animations = heldAnimations();
  fireEvent.click(within(dialog).getByRole("button", { name: m.booking_fix_email_submit() }));
  await vi.waitFor(() => {
    expect(within(dialog).getByRole("button", { busy: true })).toBeTruthy();
  });
  const sending = dialog.innerHTML;
  await live.show(pageAt("sending", "anna@example.org"));

  expect(dialog.isConnected).toBe(true);
  expect(dialog.hasAttribute("data-closed")).toBe(true);
  expect(dialog.innerHTML).toBe(sending);
  expect(dialog.textContent).toContain(ANNA);
  expect(rowText()).toContain("anna@example.org");
  expect(failureToast()).toBeNull();

  await act(async () => {
    animations.finish();
  });
  await vi.waitFor(() => {
    expect(dialog.isConnected).toBe(false);
  });
});

test("the dialog closes, unchanged, when there is nothing left to fix, and stays closed at the next failure", async () => {
  using live = await renderLive(pageAt("undelivered", ANNA));
  fireEvent.click(within(page()).getByRole("button", { name: m.booking_fix_email_action() }));
  const dialog = await screen.findByRole("dialog");
  {
    using animations = heldAnimations();
    const before = dialog.innerHTML;
    // An admin sent it again.
    await live.show(pageAt("sending", ANNA));
    expect(dialog.hasAttribute("data-closed")).toBe(true);
    expect(dialog.innerHTML).toBe(before);
    await act(async () => {
      animations.finish();
    });
    await vi.waitFor(() => {
      expect(dialog.isConnected).toBe(false);
    });
  }
  await live.show(pageAt("undelivered", ANNA));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(failureToast()).toMatchObject({ description: ANNA });
});

test("back closes the dialog, on the same page, and the toast is back; closing it leaves no entry behind", async () => {
  using live = await renderLive(pageAt("undelivered", ANNA));
  const fix = within(page()).getByRole("button", { name: m.booking_fix_email_action() });
  fireEvent.click(fix);
  await screen.findByRole("dialog");
  expect(live.router.history.location.state.overlay).toBe(true);
  await act(async () => {
    live.router.history.back();
  });
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  await vi.waitFor(() => {
    expect(failureToast()).not.toBeNull();
  });
  expect(live.router.history.location.state.overlay).toBeUndefined();

  fireEvent.click(fix);
  const dialog = await screen.findByRole("dialog");
  fireEvent.keyDown(dialog, { key: "Escape" });
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  await vi.waitFor(() => {
    expect(live.router.history.location.state.overlay).toBeUndefined();
  });
  await vi.waitFor(() => {
    expect(failureToast()).not.toBeNull();
  });
});

test("the dialog sends the new address and closes, or shows why it was refused on the field", async () => {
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
  fireEvent.click(screen.getByRole("button", { name: m.booking_fix_email_action() }));
  const dialog = within(await screen.findByRole("dialog"));

  const field = dialog.getByLabelText<HTMLInputElement>(m.booking_fix_email_label());
  // The address that failed, as it is, would only fail again.
  fireEvent.click(dialog.getByRole("button", { name: m.booking_fix_email_submit() }));
  expect(await dialog.findByText(m.booking_fix_email_same())).toBeTruthy();
  expect(onChangeEmail).not.toHaveBeenCalled();

  fireEvent.change(field, { target: { value: "anna@example.org" } });
  fireEvent.click(dialog.getByRole("button", { name: m.booking_fix_email_submit() }));
  expect(await dialog.findByText(m.booking_fix_email_too_many())).toBeTruthy();
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(onChangeEmail).toHaveBeenLastCalledWith("anna@example.org");

  // The test-address picker fills the field, where the page asks for it.
  fireEvent.click(dialog.getByRole("button", { name: m.test_address_delayed() }));
  expect(field.value).toMatch(/^delivered\+delay\+[a-z0-9]{4}@resend\.dev$/u);
  fireEvent.click(dialog.getByRole("button", { name: m.booking_fix_email_submit() }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(onChangeEmail).toHaveBeenLastCalledWith(expect.stringMatching(/\+delay\+/u));
});

test("didn't arrive but another address isn't offered: Sofie's email instead, in the toast and on the page", async () => {
  using _view = await renderWithRouter(
    <BookingStatusView
      booking={booking({ canChangeEmail: false, confirmation: "undelivered", status: "reserved" })}
      locale="sv"
      onChangeEmail={noChange}
      testAddresses={false}
    />,
  );
  const contact = m.booking_confirmation_failed_contact({
    contact: CONTACT_EMAIL,
    email: ANNA,
  });
  // Nothing to do about it here, so this one can be closed.
  expect(failureToast()).toMatchObject({
    closeButton: true,
    description: contact,
    dismissible: true,
    hasAction: false,
  });
  expect(
    within(emailRow()).getByRole("link", { name: m.booking_email_contact() }).getAttribute("href"),
  ).toBe(`mailto:${CONTACT_EMAIL}`);
  expect(screen.queryByRole("button", { name: m.booking_fix_email_action() })).toBeNull();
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
