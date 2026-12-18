import path from "node:path";
import { readFileSync } from "node:fs";
// @vitest-environment jsdom
import { checkBooking } from "@strongbysofie/backend/src/bookingRules";
import type { BookingProblem, BookingRejection } from "@strongbysofie/backend/src/bookingRules";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { describe, expect, test, vi } from "vitest";

import { BookingPageView } from "@/components/booking/booking-page-view";
import type { OnBook, StartBookingArgs } from "@/lib/bookings";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { calendarPopovers } from "@/test/calendarPopover";
import { renderWithRouter } from "@/test/renderWithRouter";

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`expected the placeholder course ${slug}`);
  }
  return course;
}

/** Tuesdays (1 of 8 left) and Thursdays (5 of 8 left). */
const MAMMA = placeholder("mammatraning-var-2027");
/** Sundays only. */
const TJEJ = placeholder("tjejtraning-var-2027");
const FULL = placeholder("mammatraning-host-2026");

/** From Skatteverket's published test numbers; nobody's. */
const PERSONAL_NUMBER = "18900101-9802";

/** A `bookings.start` that books whatever it is sent (the route then moves on to the booking's page). */
function bookingSpy(_course: PublicCourse) {
  return vi.fn<OnBook>().mockResolvedValue(null);
}

/** A `bookings.start` that answers it didn't book, for `problems`. */
function rejectingSpy(rejection: Omit<BookingRejection, "code">) {
  const data: BookingRejection = { code: "BOOKING_REJECTED", ...rejection };
  return vi.fn<OnBook>().mockResolvedValue(data);
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function day(name: RegExp) {
  return screen.getByRole<HTMLInputElement>("checkbox", { name });
}

/** Everything a booking needs apart from its days. */
function fillRequired() {
  fill(m.book_first_name_label(), "  Anna   Maria ");
  fill(m.book_last_name_label(), " Andersson ");
  fill(m.book_personal_number_label(), PERSONAL_NUMBER);
  fill(m.book_street_label(), "Exempelgatan 1");
  fill(m.book_postal_code_label(), "21134");
  fill(m.book_city_label(), "Malmö");
  fill(m.book_email_label(), " Anna@Example.com ");
  fireEvent.click(screen.getByLabelText(m.book_ready_label()));
  fireEvent.click(screen.getByLabelText(m.book_accept_terms_label()));
}

function submitButton() {
  // While sending, the button says so, and the spinner's label joins its name.
  return screen.getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`${m.book_submit()}|${m.book_sending()}`),
  });
}

/** The bar along the bottom: the days picked, their price and the button. */
function bar(view: { container: HTMLElement }) {
  const element = view.container.querySelector<HTMLElement>("[data-booking-bar]");
  if (!element) {
    throw new Error("expected the booking bar");
  }
  return element;
}

/** How many of the form's steps are ticked off. */
function stepsDone(view: { container: HTMLElement }) {
  return view.container.querySelectorAll("[data-step-done]").length;
}

function submit() {
  fireEvent.click(submitButton());
}

function invalid(label: string) {
  return screen.getByLabelText(label).getAttribute("aria-invalid") === "true";
}

describe("what the form sends", () => {
  test("a mammaträning booking is bookings.start's args: days in course order, details, locale", async () => {
    const onBook = bookingSpy(MAMMA);
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="en"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    // Ticked Thursday first; the course's order (Tuesday, Thursday) wins.
    fireEvent.click(day(/Torsdagar/));
    fireEvent.click(day(/Tisdagar/));
    fillRequired();
    fill(m.book_baby_age_label(), " 4 months ");
    fill(m.book_instagram_label(), "@anna.tranar");
    fill(m.book_health_label(), " Sore knee ");
    submit();

    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0]).toStrictEqual({
      acceptedResponsibility: true,
      acceptedTerms: true,
      courseId: MAMMA.id,
      details: {
        babyAge: "4 months",
        health: "Sore knee",
        instagramHandle: "@anna.tranar",
      },
      locale: "en",
      participant: {
        address: { city: "Malmö", postalCode: "21134", street: "Exempelgatan 1" },
        contact: { email: "Anna@Example.com", kind: "email" },
        firstName: "Anna   Maria",
        lastName: "Andersson",
        personalNumber: PERSONAL_NUMBER,
      },
      sessionIds: ["tue", "thu"],
    } satisfies StartBookingArgs);
  });

  test("tjejträning asks no baby age, says kindly it is without babies, and has its only day picked", async () => {
    const onBook = bookingSpy(TJEJ);
    using _view = await renderWithRouter(
      <BookingPageView
        course={TJEJ}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.queryByLabelText(m.book_baby_age_label())).toBeNull();
    expect(screen.getByText(m.book_no_babies())).toBeTruthy();
    expect(screen.getByText(m.book_health_hint_tjej())).toBeTruthy();
    expect(screen.queryByText(m.book_health_hint_mamma())).toBeNull();
    expect(screen.queryByText(m.book_info_title())).toBeNull();
    expect(screen.getByText(m.terms_tjej_refund())).toBeTruthy();
    expect(screen.queryByText(m.terms_binding())).toBeNull();
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0]).toMatchObject({
      details: { babyAge: null, health: "", instagramHandle: null },
      locale: "sv",
      sessionIds: ["sun"],
    });
  });

  test("the email is optional: left empty, the booking has no contact, and the form says why to give one", async () => {
    const onBook = bookingSpy(TJEJ);
    using _view = await renderWithRouter(
      <BookingPageView
        course={TJEJ}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.getByText(m.book_email_hint())).toBeTruthy();
    // Paying comes next, with Swish; no invoice.
    expect(screen.getByText(m.book_pay_note())).toBeTruthy();
    fillRequired();
    fill(m.book_email_label(), "   ");
    submit();

    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0].participant.contact).toStrictEqual({ kind: "none" });
  });

  test("an email given must be an address", async () => {
    const onBook = bookingSpy(TJEJ);
    using _view = await renderWithRouter(
      <BookingPageView
        course={TJEJ}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fillRequired();
    fill(m.book_email_label(), "anna@");
    submit();

    expect(await screen.findByText(m.book_validation_email())).toBeTruthy();
    expect(invalid(m.book_email_label())).toBe(true);
    expect(onBook).not.toHaveBeenCalled();
  });

  test("mammaträning has its own terms and nothing about leaving the baby at home", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.getByText(m.terms_binding())).toBeTruthy();
    expect(screen.queryByText(m.terms_tjej_refund())).toBeNull();
    expect(screen.queryByText(m.book_no_babies())).toBeNull();
    expect(screen.getByText(m.book_privacy_note())).toBeTruthy();
    expect(screen.getByText(m.book_health_hint_mamma())).toBeTruthy();
  });

  test("the days come first, then Sofie's own questions in her order, with her help texts", async () => {
    const view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    const form = view.container.querySelector("form");
    const labels = Array.from(form?.querySelectorAll("input, textarea") ?? [], (input) => {
      const label = input.closest("label") ?? form?.querySelector(`label[for="${input.id}"]`);
      return label?.textContent ?? "";
    });
    expect(labels).toEqual([
      expect.stringContaining("Tisdagar"),
      expect.stringContaining("Torsdagar"),
      m.book_first_name_label(),
      m.book_last_name_label(),
      m.book_personal_number_label(),
      m.book_street_label(),
      m.book_postal_code_label(),
      m.book_city_label(),
      m.book_email_label(),
      m.book_instagram_label(),
      m.book_health_label(),
      m.book_baby_age_label(),
      m.book_ready_label(),
      m.book_accept_terms_label(),
    ]);
    expect(screen.getByText(m.book_instagram_hint())).toBeTruthy();
    // What ticking each box means is read out with the box.
    const ready = screen.getByLabelText(m.book_ready_label());
    expect(ready.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(ready.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      m.book_ready_statement(),
    );
    expect(screen.getByText(m.book_terms_accept_intro())).toBeTruthy();
  });

  test("mammaträning says what is good to know, before the form", async () => {
    const view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    const info = view.container.querySelector("[data-book-info]");
    for (const line of [
      m.book_info_first_session(),
      m.book_info_pram(),
      m.book_info_baby_age(),
      m.book_info_start(),
    ]) {
      expect(info?.textContent).toContain(line);
    }
    const form = view.container.querySelector("form");
    expect(
      info && form ? info.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING : 0,
    ).toBeTruthy();
  });

  test("a full mammaträning shows no form, and nothing about it", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={FULL}
        locale="sv"
        onBook={bookingSpy(FULL)}
        testAddresses={false}
        testData={false}
      />,
    );
    expect(screen.queryByText(m.book_info_title())).toBeNull();
  });
});

describe("days and price", () => {
  test("each day says how many places are left, and a full day can't be picked", async () => {
    const tuesdayFull: PublicCourse = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session) =>
        session.id === "tue" ? { ...session, spotsLeft: 0 } : session,
      ),
    };
    const onBook = bookingSpy(tuesdayFull);
    using _view = await renderWithRouter(
      <BookingPageView
        course={tuesdayFull}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(day(/Tisdagar/).disabled).toBe(true);
    expect(day(/Tisdagar/).closest("label")?.textContent).toContain(m.course_status_full());
    expect(day(/Torsdagar/).disabled).toBe(false);
    expect(day(/Torsdagar/).closest("label")?.textContent).toContain(
      m.course_spots_left({ left: 5, total: 8 }),
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0].sessionIds).toEqual(["thu"]);
  });

  test("the whole card ticks its box: its words, its note and its padding, not just the box", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    const card = day(/Torsdagar/).closest("label");
    const words = card?.querySelector("span span");
    if (!card || !words) {
      throw new Error("expected the day's card and its words");
    }

    fireEvent.click(words);
    expect(day(/Torsdagar/).checked).toBe(true);
    fireEvent.click(card);
    expect(day(/Torsdagar/).checked).toBe(false);
    fireEvent.click(screen.getByText(m.book_ready_label()));
    expect(screen.getByLabelText<HTMLInputElement>(m.book_ready_label()).checked).toBe(true);
  });

  test("a full day's card ticks nothing", async () => {
    const tuesdayFull: PublicCourse = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session) =>
        session.id === "tue" ? { ...session, spotsLeft: 0 } : session,
      ),
    };
    using _view = await renderWithRouter(
      <BookingPageView
        course={tuesdayFull}
        locale="sv"
        onBook={bookingSpy(tuesdayFull)}
        testAddresses={false}
        testData={false}
      />,
    );

    const card = day(/Tisdagar/).closest("label");
    if (!card) {
      throw new Error("expected the day's card");
    }
    fireEvent.click(card);
    expect(day(/Tisdagar/).checked).toBe(false);
  });

  test("a day can be unticked again, and a day without a limit or a note is just its name", async () => {
    const plain: PublicCourse = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session) => ({ ...session, note: null, spotsLeft: null })),
      spotsPerSession: null,
    };
    const onBook = bookingSpy(plain);
    const view = await renderWithRouter(
      <BookingPageView
        course={plain}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    expect(
      day(/Tisdagar/)
        .closest("label")
        ?.querySelectorAll("span span"),
    ).toHaveLength(1);
    fireEvent.click(day(/Tisdagar/));
    fireEvent.click(day(/Torsdagar/));
    fireEvent.click(day(/Tisdagar/));
    expect(day(/Tisdagar/).checked).toBe(false);
    expect(view.container.querySelector("[data-booking-total]")?.textContent).toBe(
      m.book_total({ price: priceLabel(960, "sv") }),
    );
    fillRequired();
    submit();
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0].sessionIds).toEqual(["thu"]);
  });

  test("a day without a limit still shows its note, and no places left", async () => {
    const unlimited: PublicCourse = { ...MAMMA, spotsPerSession: null };
    using _view = await renderWithRouter(
      <BookingPageView
        course={unlimited}
        locale="sv"
        onBook={bookingSpy(unlimited)}
        testAddresses={false}
        testData={false}
      />,
    );

    const card = day(/Torsdagar/).closest("label")?.textContent ?? "";
    expect(card).toContain(MAMMA.sessions[1]?.note?.sv ?? "a note");
    expect(card).not.toContain(m.course_spots_left({ left: 5, total: 8 }));
  });

  test("the price follows the days picked, and a count without a price can't be booked", async () => {
    const onePriceOnly: PublicCourse = {
      ...MAMMA,
      prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
    };
    const onBook = bookingSpy(onePriceOnly);
    const view = await renderWithRouter(
      <BookingPageView
        course={onePriceOnly}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;
    const total = () => view.container.querySelector("[data-booking-total]")?.textContent;

    // The VAT note goes with a price: in the course's prices, and under the total once there is one.
    const vatNotes = () =>
      [...view.container.querySelectorAll("[data-price-vat]")].map((note) => note.textContent);
    expect(total()).toBe(m.book_total_pick());
    expect(vatNotes()).toEqual([m.course_price_vat_none()]);
    fireEvent.click(day(/Tisdagar/));
    expect(total()).toBe(m.book_total({ price: priceLabel(960, "sv") }));
    expect(vatNotes()).toEqual([m.course_price_vat_none(), m.course_price_vat_none()]);
    fireEvent.click(day(/Torsdagar/));
    expect(total()).toContain(m.course_sessions_per_week_1());
    expect(vatNotes()).toEqual([m.course_price_vat_none()]);

    fillRequired();
    submit();
    await vi.waitFor(() => {
      expect(day(/Tisdagar/).closest("[data-slot=form-item]")?.textContent).toContain(
        m.course_sessions_per_week_1(),
      );
    });
    expect(onBook).not.toHaveBeenCalled();
  });
});

describe("the bar and the steps", () => {
  test("the bar names the days picked and their price, and holds the button", async () => {
    const view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    expect(bar(view).textContent).toContain(m.book_bar_no_days());
    expect(bar(view).contains(submitButton())).toBe(true);
    fireEvent.click(day(/Torsdagar/));
    fireEvent.click(day(/Tisdagar/));
    expect(bar(view).textContent).toContain("tisdagar och torsdagar");
    expect(bar(view).textContent).toContain(priceLabel(1650, "sv"));
  });

  test("a count of days without a price asks for another pick", async () => {
    const onePriceOnly: PublicCourse = {
      ...MAMMA,
      prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
    };
    const view = await renderWithRouter(
      <BookingPageView
        course={onePriceOnly}
        locale="sv"
        onBook={bookingSpy(onePriceOnly)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    fireEvent.click(day(/Tisdagar/));
    fireEvent.click(day(/Torsdagar/));
    expect(bar(view).textContent).toContain(m.book_bar_unavailable());
  });

  test("the steps tick off from the top as they are filled in, without marking anything wrong", async () => {
    const view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    expect(stepsDone(view)).toBe(0);
    fireEvent.click(day(/Torsdagar/));
    expect(stepsDone(view)).toBe(1);
    fillRequired();
    // Days, about you, and the optional "before we train", then the terms.
    expect(stepsDone(view)).toBe(4);
    fill(m.book_instagram_label(), "not a handle!");
    expect(stepsDone(view)).toBe(2);
    expect(screen.queryByText(m.book_validation_instagram())).toBeNull();
  });

  test("a single day course starts with its day ticked off and its price in the bar", async () => {
    const view = await renderWithRouter(
      <BookingPageView
        course={TJEJ}
        locale="en"
        onBook={bookingSpy(TJEJ)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    expect(stepsDone(view)).toBe(1);
    expect(bar(view).textContent).not.toContain(m.book_bar_no_days());
  });
});

describe("checking before sending", () => {
  test("nothing is sent until the fields make sense, and each problem is on its field", async () => {
    const onBook = bookingSpy(MAMMA);
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fill(m.book_personal_number_label(), "18900101-9803");
    fill(m.book_postal_code_label(), "2113");
    fill(m.book_instagram_label(), "not a handle!");
    // Optional, but an address when given.
    fill(m.book_email_label(), "anna@");
    submit();

    expect(await screen.findByText(m.book_validation_terms())).toBeTruthy();
    for (const message of [
      m.book_validation_days(),
      m.book_validation_first_name(),
      m.book_validation_last_name(),
      m.book_validation_email(),
      m.book_validation_personal_number(),
      m.book_validation_street(),
      m.book_validation_postal_code(),
      m.book_validation_city(),
      m.book_validation_instagram(),
      m.book_validation_ready(),
    ]) {
      expect(screen.getByText(message)).toBeTruthy();
    }
    expect(invalid(m.book_personal_number_label())).toBe(true);
    expect(invalid(m.book_first_name_label())).toBe(true);
    expect(invalid(m.book_last_name_label())).toBe(true);
    expect(onBook).not.toHaveBeenCalled();
  });

  test("the first problem from the top gets the focus: the days, then the name", async () => {
    const view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    // The bar's button, like any other submit: no day picked is the first problem.
    expect(bar(view).contains(submitButton())).toBe(true);
    submit();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(day(/Tisdagar/));
    });
    expect(day(/Tisdagar/).closest("[data-slot=form-item]")?.textContent).toContain(
      m.book_validation_days(),
    );

    fireEvent.click(day(/Torsdagar/));
    submit();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText(m.book_first_name_label()));
    });
  });

  test("first and last name are each required, with their own message", async () => {
    const onBook = bookingSpy(MAMMA);
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    fill(m.book_last_name_label(), "   ");
    submit();

    expect(await screen.findByText(m.book_validation_last_name())).toBeTruthy();
    expect(invalid(m.book_last_name_label())).toBe(true);
    expect(invalid(m.book_first_name_label())).toBe(false);
    expect(screen.queryByText(m.book_validation_first_name())).toBeNull();
    expect(onBook).not.toHaveBeenCalled();

    fill(m.book_last_name_label(), "Andersson");
    fill(m.book_first_name_label(), "");
    submit();

    expect(await screen.findByText(m.book_validation_first_name())).toBeTruthy();
    expect(invalid(m.book_first_name_label())).toBe(true);
    expect(onBook).not.toHaveBeenCalled();
  });

  test("the name fields help autofill and stop at 60 characters", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );

    const first = screen.getByLabelText<HTMLInputElement>(m.book_first_name_label());
    const last = screen.getByLabelText<HTMLInputElement>(m.book_last_name_label());
    expect([first.autocomplete, first.maxLength]).toEqual(["given-name", 60]);
    expect([last.autocomplete, last.maxLength]).toEqual(["family-name", 60]);
  });

  test("health and injuries hold at most 2000 characters", async () => {
    const onBook = bookingSpy(MAMMA);
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    // The textarea stops at its limit; pasted text past it is still checked.
    fill(m.book_health_label(), "x".repeat(2001));
    submit();

    expect(await screen.findByText(m.book_validation_too_long({ max: 2000 }))).toBeTruthy();
    expect(invalid(m.book_health_label())).toBe(true);
    expect(onBook).not.toHaveBeenCalled();
  });
});

describe("the personnummer, when the field is left", () => {
  function typeAndLeave(label: string, value: string) {
    const input = screen.getByLabelText<HTMLInputElement>(label);
    fireEvent.change(input, { target: { value } });
    // Nothing is rewritten while typing.
    expect(input.value).toBe(value);
    fireEvent.blur(input);
    return input;
  }

  test.each(["18900101-9802", "189001019802", "18900101 9802", "900101+9802"])(
    "the personnummer %s becomes ÅÅÅÅMMDD-NNNN",
    async (typed) => {
      using _view = await renderWithRouter(
        <BookingPageView
          course={MAMMA}
          locale="sv"
          onBook={bookingSpy(MAMMA)}
          testAddresses={false}
          testData={false}
        />,
      );

      expect(typeAndLeave(m.book_personal_number_label(), typed).value).toBe("18900101-9802");
    },
  );

  test("a ten-digit personnummer gets the latest century, and one earlier with a plus", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );

    // 850709-9805: a made-up number whose check digit holds.
    expect(typeAndLeave(m.book_personal_number_label(), "8507099805").value).toBe("19850709-9805");
    expect(typeAndLeave(m.book_personal_number_label(), "850709-9805").value).toBe("19850709-9805");
    expect(typeAndLeave(m.book_personal_number_label(), "850709+9805").value).toBe("18850709-9805");
  });

  test("a personnummer that isn't valid is left as typed, with the field's error on submit", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(typeAndLeave(m.book_personal_number_label(), "850709-98").value).toBe("850709-98");
    submit();
    expect(await screen.findByText(m.book_validation_personal_number())).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>(m.book_personal_number_label()).value).toBe(
      "850709-98",
    );
  });
});

describe("what bookings.start says no to", () => {
  const fieldProblems: ReadonlyArray<[BookingProblem, () => string]> = [
    ["FIRST_NAME_INVALID", m.book_first_name_label],
    ["LAST_NAME_INVALID", m.book_last_name_label],
    ["EMAIL_INVALID", m.book_email_label],
    ["PERSONAL_NUMBER_INVALID", m.book_personal_number_label],
    ["ADDRESS_STREET_INVALID", m.book_street_label],
    ["ADDRESS_POSTAL_CODE_INVALID", m.book_postal_code_label],
    ["ADDRESS_CITY_INVALID", m.book_city_label],
    ["BABY_AGE_TOO_LONG", m.book_baby_age_label],
    ["INSTAGRAM_INVALID", m.book_instagram_label],
    ["HEALTH_TOO_LONG", m.book_health_label],
  ];

  test.each(fieldProblems)("%s lands on its own field", async (problem, label) => {
    const onBook = rejectingSpy({ fullSessionIds: [], problems: [problem] });
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(invalid(label())).toBe(true);
    });
    // The alert for the booking as a whole stays empty.
    expect(screen.getByRole("alert").textContent).toBe("");
  });

  const dayProblems: ReadonlyArray<BookingProblem> = [
    "SESSIONS_EMPTY",
    "SESSION_DUPLICATE",
    "SESSION_UNKNOWN",
    "PRICE_MISSING",
  ];

  test.each(dayProblems)("%s lands on the days", async (problem) => {
    const onBook = rejectingSpy({ fullSessionIds: [], problems: [problem] });
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(
        day(/Tisdagar/)
          .closest("[data-slot=form-item]")
          ?.querySelector("[data-slot=form-message]"),
      ).not.toBeNull();
    });
  });

  test("a day that filled up is unticked and named, and the rest of the form is kept", async () => {
    const onBook = rejectingSpy({ fullSessionIds: ["tue"], problems: ["SESSION_FULL"] });
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Tisdagar/));
    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    expect(await screen.findByText(m.book_problem_session_full({ days: "tisdagar" }))).toBeTruthy();
    expect(day(/Tisdagar/).checked).toBe(false);
    expect(day(/Torsdagar/).checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>(m.book_street_label()).value).toBe(
      "Exempelgatan 1",
    );
  });

  const wholeBookingProblems: ReadonlyArray<[BookingProblem, () => string]> = [
    ["TOO_MANY_ATTEMPTS", m.book_problem_too_many_attempts],
    ["BUSY", m.book_problem_busy],
    ["PAYMENT_NOT_SET_UP", m.book_problem_payment_not_set_up],
    ["COURSE_NOT_OPEN", m.book_problem_course_not_open],
    ["COURSE_ENDED", m.book_problem_course_ended],
    ["COURSE_NOT_FOUND", m.book_problem_course_not_open],
  ];

  test.each(wholeBookingProblems)("%s shows above the button", async (problem, message) => {
    const onBook = rejectingSpy({ fullSessionIds: [], problems: [problem] });
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(message());
    expect(
      alert.compareDocumentPosition(submitButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("a call that fails, even with a ConvexError, says the booking wasn't sent", async () => {
    const onBook = vi.fn<OnBook>().mockRejectedValue(new ConvexError({ code: "SOMETHING_ELSE" }));
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    expect((await screen.findByRole("alert")).textContent).toBe(m.book_failed());
  });

  test("any other failure says the booking wasn't sent, without repeating what was typed", async () => {
    const onBook = vi.fn<OnBook>().mockRejectedValue(new Error("socket closed"));
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    expect((await screen.findByRole("alert")).textContent).toBe(m.book_failed());
    // Still there to send again.
    expect(screen.getByLabelText<HTMLInputElement>(m.book_personal_number_label()).value).toBe(
      PERSONAL_NUMBER,
    );
  });
});

describe("a single class", () => {
  test("is named by its date, shown as fixed, and priced without 'a week'", async () => {
    const single: PublicCourse = {
      ...TJEJ,
      sessions: [
        { endTime: "19:15", id: "tue", note: null, spotsLeft: 9, startTime: "18:00", weekday: 2 },
      ],
      startDate: "2026-12-29",
      weeks: 1,
    };
    const onBook = bookingSpy(single);
    const view = await renderWithRouter(
      <BookingPageView
        course={single}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );
    using _view = view;

    const brief = screen.getByRole("heading", { level: 1 }).closest("section")?.textContent ?? "";
    expect(brief).toContain("Tisdag 29 december 18:00–19:15");
    expect(brief).toContain(priceLabel(1299, "sv"));
    expect(brief).not.toContain(m.course_sessions_per_week_1());
    expect(brief).not.toContain("Tisdagar");
    expect(brief).not.toContain(m.course_weeks({ weeks: 1 }));
    // One class is nothing to choose between: it is shown, with its places, not ticked.
    expect(screen.queryByRole("checkbox", { name: /Tisdag/ })).toBeNull();
    const fixed = view.container.querySelector("[data-fixed-day]")?.textContent ?? "";
    expect(fixed).toContain("Tisdag 29 december 18:00–19:15");
    expect(fixed).toContain(m.course_spots_left({ left: 9, total: 14 }));
    expect(view.container.querySelector("[data-booking-total]")?.textContent).toBe(
      m.book_total({ price: priceLabel(1299, "sv") }),
    );

    fillRequired();
    submit();
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0].sessionIds).toEqual(["tue"]);
  });
});

describe("sending", () => {
  test("the button can't send the booking twice while it is being sent", async () => {
    const sending = Promise.withResolvers<void>();
    const onBook = vi.fn<OnBook>(async () => {
      await sending.promise;
      return null;
    });
    using _view = await renderWithRouter(
      <BookingPageView
        course={TJEJ}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );
    fillRequired();
    const form = submitButton().closest("form");
    if (!form) {
      throw new Error("expected the form");
    }

    // Two submits before React has drawn the busy button, then a tap on it.
    fireEvent.submit(form);
    fireEvent.submit(form);
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    await vi.waitFor(() => {
      expect(submitButton().disabled).toBe(true);
    });
    expect(submitButton().textContent).toBe(m.book_sending());
    expect(submitButton().hasAttribute("data-pending")).toBe(true);
    submit();
    expect(onBook).toHaveBeenCalledOnce();

    sending.resolve();
    await vi.waitFor(() => {
      expect(submitButton().disabled).toBe(false);
    });
    expect(onBook).toHaveBeenCalledOnce();
  });
});

describe("a course that can't be booked", () => {
  test("a full course offers Sofie's email instead of the form", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={FULL}
        locale="sv"
        onBook={bookingSpy(FULL)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.queryByRole("button", { name: m.book_submit() })).toBeNull();
    expect(screen.getByText(m.book_full_title())).toBeTruthy();
    expect(screen.getByRole("link", { name: m.book_contact_cta() }).getAttribute("href")).toBe(
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(FULL.title.sv)}`,
    );
  });

  test("an open course whose every day is full does the same", async () => {
    const soldOut: PublicCourse = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session) => ({ ...session, spotsLeft: 0 })),
    };
    using _view = await renderWithRouter(
      <BookingPageView
        course={soldOut}
        locale="sv"
        onBook={bookingSpy(soldOut)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.queryByRole("button", { name: m.book_submit() })).toBeNull();
    expect(screen.getByText(m.book_full_title())).toBeTruthy();
  });

  test("a finished course says so", async () => {
    const finished: PublicCourse = { ...FULL, status: "closed" };
    using _view = await renderWithRouter(
      <BookingPageView
        course={finished}
        locale="sv"
        onBook={bookingSpy(finished)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.queryByRole("button", { name: m.book_submit() })).toBeNull();
    expect(screen.getByText(m.book_closed_title())).toBeTruthy();
  });
});

describe("the calendar", () => {
  test.each([MAMMA, FULL, { ...FULL, status: "closed" } satisfies PublicCourse])(
    "every day of $slug ($status) can go into a calendar from its own popover",
    async (course) => {
      using view = await renderWithRouter(
        <BookingPageView
          course={course}
          locale="sv"
          onBook={bookingSpy(course)}
          testAddresses={false}
          testData={false}
        />,
      );
      expect(calendarPopovers(view.container).map((calendar) => calendar.hrefs)).toEqual(
        course.sessions.map((session) => [
          `/calendar/${course.slug}/google/${session.id}`,
          `/calendar/${course.slug}.ics?sessions=${session.id}`,
        ]),
      );
    },
  );
});

describe("the test data button", () => {
  test("isn't there unless the page is told it is a test deployment", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.queryByRole("button", { name: m.test_data_fill() })).toBeNull();
  });

  test("fills a booking that passes the backend's check, on a day with a place left, without sending it", async () => {
    // Tuesdays are full here, so the first free day is Thursday.
    const course: PublicCourse = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session) =>
        session.id === "tue" ? { ...session, spotsLeft: 0 } : session,
      ),
    };
    const onBook = bookingSpy(course);
    using _view = await renderWithRouter(
      <BookingPageView
        course={course}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: m.test_data_fill() }));
    await vi.waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>(m.book_last_name_label()).value).toMatch(
        /^Testsson \d+$/,
      );
    });
    expect(screen.getByLabelText<HTMLInputElement>(m.book_first_name_label()).value).toBe("Test");
    expect(onBook).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>(m.book_email_label()).value).toMatch(
      /@example\.com$/,
    );
    expect(day(/Torsdagar/).checked).toBe(true);

    submit();
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    const sent = onBook.mock.calls[0]?.[0];
    if (!sent) {
      throw new Error("expected the booking to have been sent");
    }
    expect(checkBooking({ course, request: sent, today: "2026-12-16" })).toMatchObject({
      ok: true,
    });
    expect(sent.details.babyAge).not.toBeNull();
    expect(sent.details.health).not.toBe("");
    expect(sent.details.instagramHandle).not.toBeNull();
    expect(sent.acceptedResponsibility).toBe(true);
  });

  test("keeps an email address the tester already typed", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={TJEJ}
        locale="sv"
        onBook={bookingSpy(TJEJ)}
        testAddresses={false}
        testData
      />,
    );

    fill(m.book_email_label(), "jag@example.org");
    fireEvent.click(screen.getByRole("button", { name: m.test_data_fill() }));
    await vi.waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>(m.book_first_name_label()).value).not.toBe("");
    });
    expect(screen.getByLabelText<HTMLInputElement>(m.book_email_label()).value).toBe(
      "jag@example.org",
    );
  });
});

describe("the test-address picker", () => {
  test("isn't there unless the page asks for it (production)", async () => {
    using _view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );

    expect(screen.queryByText(m.test_address_label())).toBeNull();
    expect(screen.queryByRole("button", { name: m.test_address_bounced() })).toBeNull();
  });

  test("a chip fills the email with its test address and a unique label, which the booking sends", async () => {
    const onBook = bookingSpy(MAMMA);
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testAddresses testData={false} />,
    );
    const email = () => screen.getByLabelText<HTMLInputElement>(m.book_email_label()).value;
    // A group named by its label, so a screen reader says what the chips are for.
    expect(screen.getByRole("group", { name: m.test_address_label() })).toBeTruthy();

    for (const [chip, address] of [
      [m.test_address_delivered(), /^delivered\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_delayed(), /^delivered\+delay\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_bounced(), /^bounced\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_complained(), /^complained\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_suppressed(), /^suppressed\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_flaky(), /^delivered\+flaky\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_rejected(), /^delivered\+reject\+[a-z0-9]{4}@resend\.dev$/u],
      [m.test_address_silent(), /^delivered\+silent\+[a-z0-9]{4}@resend\.dev$/u],
    ] as const) {
      fireEvent.click(screen.getByRole("button", { name: chip }));
      expect(email()).toMatch(address);
    }
    // Each press makes a new address, so one test booking after another isn't one address's.
    const first = email();
    fireEvent.click(screen.getByRole("button", { name: m.test_address_silent() }));
    expect(email()).not.toBe(first);

    fillRequired();
    fireEvent.click(screen.getByRole("button", { name: m.test_address_bounced() }));
    fireEvent.click(day(/Tisdagar/));
    submit();
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0].participant.contact).toStrictEqual({
      email: expect.stringMatching(/^bounced\+[a-z0-9]{4}@resend\.dev$/u),
      kind: "email",
    });
  });
});

describe("problems with the days, for every way of reaching them", () => {
  test("with the first day full, pressing Boka with no day lands on a day that can be ticked, and the days say why", async () => {
    const firstFull: PublicCourse = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session, index) =>
        index === 0 ? { ...session, spotsLeft: 0 } : session,
      ),
    };
    using view = await renderWithRouter(
      <BookingPageView
        course={firstFull}
        locale="sv"
        onBook={bookingSpy(firstFull)}
        testAddresses={false}
        testData={false}
      />,
    );
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(day(/Torsdagar/));
    });
    const message = screen.getByText(m.book_validation_days());
    const group = screen.getByRole("group", { name: m.book_days_hint() });
    expect(day(/Torsdagar/).getAttribute("aria-invalid")).toBe("true");
    // A group isn't a field: it points at the message, and only the boxes are invalid.
    expect(group.getAttribute("aria-invalid")).toBeNull();
    for (const element of [group, day(/Torsdagar/)]) {
      expect(element.getAttribute("aria-describedby")).toBe(message.id);
    }
    // Read before the cards, and seen with the first.
    expect(message.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(view.container.querySelector("[data-form-problem]")?.textContent).toBe("");
  });

  test("a single day that filled up while the form was open says so", async () => {
    const single: PublicCourse = {
      ...TJEJ,
      sessions: [
        { endTime: "19:15", id: "tue", note: null, spotsLeft: 1, startTime: "18:00", weekday: 2 },
      ],
      startDate: "2026-12-29",
      weeks: 1,
    };
    const onBook = rejectingSpy({ fullSessionIds: ["tue"], problems: ["SESSION_FULL"] });
    using _view = await renderWithRouter(
      <BookingPageView
        course={single}
        locale="sv"
        onBook={onBook}
        testAddresses={false}
        testData={false}
      />,
    );
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(
        document
          .querySelector("[data-fixed-day]")
          ?.parentElement?.querySelector("[data-slot=form-message]")?.textContent,
      ).toContain("hann precis ta slut");
    });
  });

  test("a problem with the whole booking is announced: its alert is there before its words are", async () => {
    using view = await renderWithRouter(
      <BookingPageView
        course={MAMMA}
        locale="sv"
        onBook={bookingSpy(MAMMA)}
        testAddresses={false}
        testData={false}
      />,
    );
    const alert = view.container.querySelector("[data-form-problem]");
    expect(alert?.getAttribute("role")).toBe("alert");
    expect(alert?.textContent).toBe("");
  });

  test("whatever gets the focus in the form stops clear of the bar along the bottom", () => {
    const appCss = readFileSync(path.resolve(import.meta.dirname, "../../styles/app.css"), "utf8");
    expect(appCss).toContain("[data-booking-form] :is(a, button, summary, input, textarea) {");
  });
});
