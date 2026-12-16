// @vitest-environment jsdom
import { checkBooking } from "@strongbysofie/backend/src/bookingRules";
import type { BookingProblem, BookingRejection } from "@strongbysofie/backend/src/bookingRules";
import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen, within } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { describe, expect, test, vi } from "vitest";

import { BookingPageView } from "@/components/booking/booking-page-view";
import type { StartBookingArgs } from "@/lib/bookings";
import { priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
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

function confirmationFor(course: PublicCourse, args: StartBookingArgs): BookingConfirmation {
  const sessions = course.sessions
    .filter((session) => args.sessionIds.includes(session.id))
    .map(({ spotsLeft: _spotsLeft, ...session }) => session);
  return {
    amountSek:
      course.prices.find((price) => price.sessionsPerWeek === sessions.length)?.amountSek ?? 0,
    course: {
      id: course.id,
      kind: course.kind,
      slug: course.slug,
      startDate: course.startDate,
      title: course.title,
      venue: course.venue,
      weeks: course.weeks,
    },
    participant: { email: "anna@example.com", name: "Anna Andersson" },
    reference: "SBS7KQ2MXHP",
    sessions,
    sessionsPerWeek: sessions.length,
    status: "booked",
  };
}

type OnBook = (args: StartBookingArgs) => Promise<BookingConfirmation>;

/** A `bookings.start` that books whatever it is sent. */
function bookingSpy(course: PublicCourse) {
  return vi.fn<OnBook>(async (args) => confirmationFor(course, args));
}

/** A `bookings.start` that rejects with `problems`. */
function rejectingSpy(rejection: Omit<BookingRejection, "code">) {
  const data: BookingRejection = { code: "BOOKING_REJECTED", ...rejection };
  return vi.fn<OnBook>().mockRejectedValue(new ConvexError(data));
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function day(name: RegExp) {
  return screen.getByRole<HTMLInputElement>("checkbox", { name });
}

/** Everything a booking needs apart from its days. */
function fillRequired() {
  fill(m.book_name_label(), "  Anna   Andersson ");
  fill(m.book_email_label(), " Anna@Example.com ");
  fill(m.book_phone_label(), "070-123 45 67");
  fill(m.book_personal_number_label(), PERSONAL_NUMBER);
  fill(m.book_street_label(), "Exempelgatan 1");
  fill(m.book_postal_code_label(), "21134");
  fill(m.book_city_label(), "Malmö");
  fireEvent.click(screen.getByLabelText(m.book_experience_some()));
  fireEvent.click(screen.getByLabelText(m.book_accept_terms()));
}

function submitButton() {
  // While sending, the spinner's label joins the button's name.
  return screen.getByRole<HTMLButtonElement>("button", { name: new RegExp(m.book_submit()) });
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
      <BookingPageView course={MAMMA} locale="en" onBook={onBook} testData={false} />,
    );

    // Ticked Thursday first; the course's order (Tuesday, Thursday) wins.
    fireEvent.click(day(/Torsdagar/));
    fireEvent.click(day(/Tisdagar/));
    fillRequired();
    fill(m.book_baby_age_label(), " 4 months ");
    fill(m.book_instagram_label(), "@anna.tranar");
    fill(m.book_note_label(), " Sore knee ");
    fireEvent.click(screen.getByLabelText(m.book_group_chat_label()));
    submit();

    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0]).toStrictEqual({
      acceptedTerms: true,
      courseId: MAMMA.id,
      details: {
        babyAge: "4 months",
        experience: "some",
        instagramHandle: "@anna.tranar",
        joinGroupChat: false,
        note: "Sore knee",
      },
      locale: "en",
      participant: {
        address: { city: "Malmö", postalCode: "21134", street: "Exempelgatan 1" },
        email: "Anna@Example.com",
        name: "Anna   Andersson",
        personalNumber: PERSONAL_NUMBER,
        phone: "070-123 45 67",
      },
      sessionIds: ["tue", "thu"],
    } satisfies StartBookingArgs);
  });

  test("tjejträning asks no baby age, says kindly it is without babies, and has its only day picked", async () => {
    const onBook = bookingSpy(TJEJ);
    using _view = await renderWithRouter(
      <BookingPageView course={TJEJ} locale="sv" onBook={onBook} testData={false} />,
    );

    expect(screen.queryByLabelText(m.book_baby_age_label())).toBeNull();
    expect(screen.getByText(m.book_no_babies())).toBeTruthy();
    expect(screen.getByText(m.terms_tjej_refund())).toBeTruthy();
    expect(screen.queryByText(m.terms_binding())).toBeNull();
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0]).toMatchObject({
      details: { babyAge: null, instagramHandle: null, joinGroupChat: true, note: "" },
      locale: "sv",
      sessionIds: ["sun"],
    });
  });

  test("mammaträning has its own terms and nothing about leaving the baby at home", async () => {
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={bookingSpy(MAMMA)} testData={false} />,
    );

    expect(screen.getByText(m.terms_binding())).toBeTruthy();
    expect(screen.queryByText(m.terms_tjej_refund())).toBeNull();
    expect(screen.queryByText(m.book_no_babies())).toBeNull();
    expect(screen.getByText(m.book_privacy_note())).toBeTruthy();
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
      <BookingPageView course={tuesdayFull} locale="sv" onBook={onBook} testData={false} />,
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

  test("the price follows the days picked, and a count without a price can't be booked", async () => {
    const onePriceOnly: PublicCourse = {
      ...MAMMA,
      prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
    };
    const onBook = bookingSpy(onePriceOnly);
    const view = await renderWithRouter(
      <BookingPageView course={onePriceOnly} locale="sv" onBook={onBook} testData={false} />,
    );
    using _view = view;
    const total = () => view.container.querySelector("[data-booking-total]")?.textContent;

    expect(total()).toBe(m.book_total_pick());
    fireEvent.click(day(/Tisdagar/));
    expect(total()).toBe(m.book_total({ price: priceLabel(960, "sv") }));
    fireEvent.click(day(/Torsdagar/));
    expect(total()).toContain(m.course_sessions_per_week_1());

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

describe("checking before sending", () => {
  test("nothing is sent until the fields make sense, and each problem is on its field", async () => {
    const onBook = bookingSpy(MAMMA);
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
    );

    fill(m.book_phone_label(), "08-12");
    fill(m.book_personal_number_label(), "18900101-9803");
    fill(m.book_postal_code_label(), "2113");
    fill(m.book_instagram_label(), "not a handle!");
    submit();

    expect(await screen.findByText(m.book_validation_terms())).toBeTruthy();
    for (const message of [
      m.book_validation_days(),
      m.book_validation_name(),
      m.book_validation_email(),
      m.book_validation_phone(),
      m.book_validation_personal_number(),
      m.book_validation_street(),
      m.book_validation_postal_code(),
      m.book_validation_city(),
      m.book_validation_experience(),
      m.book_validation_instagram(),
    ]) {
      expect(screen.getByText(message)).toBeTruthy();
    }
    expect(invalid(m.book_personal_number_label())).toBe(true);
    expect(onBook).not.toHaveBeenCalled();
  });
});

describe("personnummer and phone number, when the field is left", () => {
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
        <BookingPageView course={MAMMA} locale="sv" onBook={bookingSpy(MAMMA)} testData={false} />,
      );

      expect(typeAndLeave(m.book_personal_number_label(), typed).value).toBe("18900101-9802");
    },
  );

  test("a ten-digit personnummer gets the latest century, and one earlier with a plus", async () => {
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={bookingSpy(MAMMA)} testData={false} />,
    );

    // 850709-9805: a made-up number whose check digit holds.
    expect(typeAndLeave(m.book_personal_number_label(), "8507099805").value).toBe("19850709-9805");
    expect(typeAndLeave(m.book_personal_number_label(), "850709-9805").value).toBe("19850709-9805");
    expect(typeAndLeave(m.book_personal_number_label(), "850709+9805").value).toBe("18850709-9805");
  });

  test("a personnummer that isn't valid is left as typed, with the field's error on submit", async () => {
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={bookingSpy(MAMMA)} testData={false} />,
    );

    expect(typeAndLeave(m.book_personal_number_label(), "850709-98").value).toBe("850709-98");
    submit();
    expect(await screen.findByText(m.book_validation_personal_number())).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>(m.book_personal_number_label()).value).toBe(
      "850709-98",
    );
  });

  test.each([
    "0701234567",
    "070 123 45 67",
    "+46 70 123 45 67",
    "+46701234567",
    "0046 70 123 45 67",
  ])("the Swedish number %s is shown as 070-123 45 67", async (typed) => {
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={bookingSpy(MAMMA)} testData={false} />,
    );

    expect(typeAndLeave(m.book_phone_label(), typed).value).toBe("070-123 45 67");
  });

  test("a number from another country is accepted with its country code, and sent", async () => {
    const onBook = bookingSpy(TJEJ);
    using _view = await renderWithRouter(
      <BookingPageView course={TJEJ} locale="sv" onBook={onBook} testData={false} />,
    );

    fillRequired();
    expect(typeAndLeave(m.book_phone_label(), "+44 7700 900123").value).toBe("+44 7700900123");
    submit();
    await vi.waitFor(() => {
      expect(onBook).toHaveBeenCalledOnce();
    });
    expect(onBook.mock.calls[0]?.[0].participant.phone).toBe("+44 7700900123");
  });

  test.each(["070-123 45", "ring mig", "7700 900123"])(
    "the phone number %s is refused and left as typed",
    async (typed) => {
      const onBook = bookingSpy(TJEJ);
      using _view = await renderWithRouter(
        <BookingPageView course={TJEJ} locale="sv" onBook={onBook} testData={false} />,
      );

      fillRequired();
      expect(typeAndLeave(m.book_phone_label(), typed).value).toBe(typed);
      submit();
      expect(await screen.findByText(m.book_validation_phone())).toBeTruthy();
      expect(screen.getByLabelText<HTMLInputElement>(m.book_phone_label()).value).toBe(typed);
      expect(onBook).not.toHaveBeenCalled();
    },
  );
});

describe("what bookings.start says no to", () => {
  const fieldProblems: ReadonlyArray<[BookingProblem, () => string]> = [
    ["NAME_INVALID", m.book_name_label],
    ["EMAIL_INVALID", m.book_email_label],
    ["PHONE_INVALID", m.book_phone_label],
    ["PERSONAL_NUMBER_INVALID", m.book_personal_number_label],
    ["ADDRESS_STREET_INVALID", m.book_street_label],
    ["ADDRESS_POSTAL_CODE_INVALID", m.book_postal_code_label],
    ["ADDRESS_CITY_INVALID", m.book_city_label],
    ["BABY_AGE_TOO_LONG", m.book_baby_age_label],
    ["INSTAGRAM_INVALID", m.book_instagram_label],
    ["NOTE_TOO_LONG", m.book_note_label],
  ];

  test.each(fieldProblems)("%s lands on its own field", async (problem, label) => {
    const onBook = rejectingSpy({ fullSessionIds: [], problems: [problem] });
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
    );

    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    await vi.waitFor(() => {
      expect(invalid(label())).toBe(true);
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(m.book_done_title())).toBeNull();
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
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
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
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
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
    ["COURSE_NOT_OPEN", m.book_problem_course_not_open],
    ["COURSE_NOT_FOUND", m.book_problem_course_not_open],
  ];

  test.each(wholeBookingProblems)("%s shows above the button", async (problem, message) => {
    const onBook = rejectingSpy({ fullSessionIds: [], problems: [problem] });
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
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

  test("any other failure says the booking wasn't sent, without repeating what was typed", async () => {
    const onBook = vi.fn<OnBook>().mockRejectedValue(new Error("socket closed"));
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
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

describe("after booking", () => {
  test("the confirmation replaces the form, from what bookings.start answered", async () => {
    const onBook = bookingSpy(MAMMA);
    const view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={onBook} testData={false} />,
    );
    using _view = view;

    fireEvent.click(day(/Tisdagar/));
    fireEvent.click(day(/Torsdagar/));
    fillRequired();
    submit();

    expect(
      await screen.findByRole("heading", { level: 1, name: m.book_done_title() }),
    ).toBeTruthy();
    const confirmation = view.container.querySelector<HTMLElement>("[data-booking-confirmation]");
    if (!confirmation) {
      throw new Error("expected the confirmation");
    }
    const text = confirmation.textContent ?? "";
    for (const expected of [
      "SBS7KQ2MXHP",
      MAMMA.title.sv,
      "Tisdagar 10:00–11:00",
      "Torsdagar 10:00–11:00",
      priceLabel(1650, "sv"),
      m.book_done_invoice(),
      m.book_done_email({ email: "anna@example.com" }),
    ]) {
      expect(text).toContain(expected);
    }
    // Nothing typed for the invoice is shown back, and the form is gone.
    expect(text).not.toContain("9802");
    expect(text).not.toContain("Exempelgatan");
    expect(screen.queryByRole("button", { name: m.book_submit() })).toBeNull();
    expect(within(confirmation).getByRole("link", { name: m.book_done_home() })).toBeTruthy();
  });

  test("a single class is confirmed by its date", async () => {
    const single: PublicCourse = {
      ...TJEJ,
      sessions: [
        { endTime: "19:15", id: "tue", note: null, spotsLeft: 9, startTime: "18:00", weekday: 2 },
      ],
      startDate: "2026-12-29",
      weeks: 1,
    };
    const view = await renderWithRouter(
      <BookingPageView course={single} locale="sv" onBook={bookingSpy(single)} testData={false} />,
    );
    using _view = view;

    // The page and the form name it by its date too.
    expect(screen.getByRole("heading", { level: 1 }).closest("section")?.textContent).toContain(
      "Tisdag 29 december 18:00–19:15",
    );
    // One class is nothing to choose between: it is shown, with its places, not ticked.
    expect(screen.queryByRole("checkbox", { name: /Tisdag/ })).toBeNull();
    const fixed = view.container.querySelector("[data-fixed-day]")?.textContent ?? "";
    expect(fixed).toContain("Tisdag 29 december 18:00–19:15");
    expect(fixed).toContain(m.course_spots_left({ left: 9, total: 14 }));
    // Its price is the price of the class, not of "once a week".
    const brief = screen.getByRole("heading", { level: 1 }).closest("section")?.textContent ?? "";
    expect(brief).toContain(priceLabel(1299, "sv"));
    expect(brief).not.toContain(m.course_sessions_per_week_1());
    expect(brief).not.toContain("Tisdagar");
    expect(brief).not.toContain(m.course_weeks({ weeks: 1 }));
    expect(view.container.querySelector("[data-booking-total]")?.textContent).toBe(
      m.book_total({ price: priceLabel(1299, "sv") }),
    );
    fillRequired();
    submit();

    await screen.findByRole("heading", { level: 1, name: m.book_done_title() });
    const text = view.container.querySelector("[data-booking-confirmation]")?.textContent ?? "";
    expect(text).toContain("Tisdag 29 december 18:00–19:15");
    expect(text).not.toContain(m.book_done_starts({ date: "29 december 2026", weeks: 1 }));
    expect(text).toContain(m.book_no_babies());
  });

  test("a new visit starts from an empty form", async () => {
    const onBook = bookingSpy(TJEJ);
    {
      using _first = await renderWithRouter(
        <BookingPageView course={TJEJ} locale="sv" onBook={onBook} testData={false} />,
      );
      fillRequired();
      submit();
      await screen.findByRole("heading", { level: 1, name: m.book_done_title() });
    }
    using _second = await renderWithRouter(
      <BookingPageView course={TJEJ} locale="sv" onBook={onBook} testData={false} />,
    );

    expect(screen.queryByText(m.book_done_title())).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>(m.book_name_label()).value).toBe("");
    expect(screen.getByLabelText<HTMLInputElement>(m.book_personal_number_label()).value).toBe("");
  });

  test("the button can't send the booking twice while it is being sent", async () => {
    const sending = Promise.withResolvers<BookingConfirmation>();
    const onBook = vi.fn<OnBook>(async () => await sending.promise);
    using _view = await renderWithRouter(
      <BookingPageView course={TJEJ} locale="sv" onBook={onBook} testData={false} />,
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
    submit();
    expect(onBook).toHaveBeenCalledOnce();

    const sent = onBook.mock.calls[0]?.[0];
    if (!sent) {
      throw new Error("expected the booking to have been sent");
    }
    sending.resolve(confirmationFor(TJEJ, sent));
    expect(await screen.findByText(m.book_done_title())).toBeTruthy();
    expect(onBook).toHaveBeenCalledOnce();
  });
});

describe("a course that can't be booked", () => {
  test("a full course offers Sofie's email instead of the form", async () => {
    using _view = await renderWithRouter(
      <BookingPageView course={FULL} locale="sv" onBook={bookingSpy(FULL)} testData={false} />,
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
        testData={false}
      />,
    );

    expect(screen.queryByRole("button", { name: m.book_submit() })).toBeNull();
    expect(screen.getByText(m.book_closed_title())).toBeTruthy();
  });
});

describe("the test data button", () => {
  test("isn't there unless the page is told it is a test deployment", async () => {
    using _view = await renderWithRouter(
      <BookingPageView course={MAMMA} locale="sv" onBook={bookingSpy(MAMMA)} testData={false} />,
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
      <BookingPageView course={course} locale="sv" onBook={onBook} testData />,
    );

    fireEvent.click(screen.getByRole("button", { name: m.test_data_fill() }));
    await vi.waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>(m.book_name_label()).value).toMatch(
        /^Test Testsson \d+$/,
      );
    });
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
  });

  test("keeps an email address the tester already typed", async () => {
    using _view = await renderWithRouter(
      <BookingPageView course={TJEJ} locale="sv" onBook={bookingSpy(TJEJ)} testData />,
    );

    fill(m.book_email_label(), "jag@example.org");
    fireEvent.click(screen.getByRole("button", { name: m.test_data_fill() }));
    await vi.waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>(m.book_name_label()).value).not.toBe("");
    });
    expect(screen.getByLabelText<HTMLInputElement>(m.book_email_label()).value).toBe(
      "jag@example.org",
    );
  });
});
