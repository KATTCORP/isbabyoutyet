// @vitest-environment jsdom
import { MALMO_MUAY_THAI, PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { SellerVat } from "@strongbysofie/backend/src/seller";
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { CourseFormView } from "@/components/admin/course-form";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { blankCourseFormValues, copiedCourseFormValues, courseFormValues } from "@/lib/course-form";
import type { CourseFormValues, CourseInput } from "@/lib/course-form";
import { m } from "@/paraglide/messages";
import { cookieName } from "@/paraglide/runtime";
import { renderWithRouter } from "@/test/renderWithRouter";

type Save = (course: CourseInput) => Promise<void>;

/** What the price labels say they are in before the seller details are saved, as `renderForm` renders. */
const UNIT = m.admin_course_price_unit_maybe_vat();

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function valueOf(label: string) {
  return screen.getByLabelText<HTMLInputElement>(label).value;
}

async function renderForm(opts: {
  bookingCount: number;
  defaultValues: CourseFormValues;
  onSave: Save;
  testData: boolean;
}) {
  return await renderWithRouter(
    <CourseFormView
      bookingCount={opts.bookingCount}
      defaultValues={opts.defaultValues}
      draftKey={null}
      locale="sv"
      onSave={opts.onSave}
      priceVat={null}
      submitLabel={m.admin_save_course()}
      testData={opts.testData}
    />,
  );
}

function saving() {
  return vi.fn<Save>().mockResolvedValue(undefined);
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(m.admin_save_course()) }));
}

function preview() {
  return document.querySelector("[data-course-preview]")?.textContent ?? "";
}

/** The spring mammaträning: Tuesdays and Thursdays from Tuesday 19 January 2027. */
const SPRING = PLACEHOLDER_COURSES[0];
if (!SPRING) {
  throw new Error("expected a placeholder course");
}

/** The spring course as a draft: it saves without the question a live course asks. */
const SPRING_DRAFT: CourseFormValues = { ...courseFormValues(SPRING), status: "draft" };

/** The spring course as it is published: open, so saving it asks first. */
const SPRING_LIVE = courseFormValues(SPRING);

test("editing a course saves every field in the shape Convex takes, without an address", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: SPRING_DRAFT,
    onSave,
    testData: false,
  });

  // The address is never asked for: the backend makes it and keeps it.
  expect(screen.queryByLabelText(/slug/i)).toBeNull();
  fill(m.admin_course_title(), "Mammaträning våren 2027");
  fireEvent.click(screen.getByLabelText(new RegExp(`^${m.admin_status_full()}`)));
  fill(m.admin_course_spots(), "10");
  save();

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  const { id: _id, priceVat: _priceVat, slug: _slug, ...fields } = SPRING;
  expect(onSave.mock.calls[0]?.[0]).toStrictEqual({
    ...fields,
    sessions: SPRING.sessions.map(({ spotsLeft: _spotsLeft, ...session }) => session),
    spotsPerSession: 10,
    status: "full",
    title: { en: SPRING.title.en, sv: "Mammaträning våren 2027" },
  });
});

test("a new course needs only Swedish: a name, a description, a date and a price", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
    onSave,
    testData: false,
  });

  save();
  expect((await screen.findAllByText(m.admin_validation_required())).length).toBe(2);
  expect(screen.getByText(m.admin_problem_start_date_invalid())).toBeTruthy();
  expect(screen.getByText(m.admin_validation_price_missing())).toBeTruthy();
  // The first problem gets the focus, and nothing typed is lost.
  expect(document.activeElement).toBe(screen.getByLabelText(m.admin_course_title()));
  expect(onSave).not.toHaveBeenCalled();

  fill(m.admin_course_title(), "Mammaträning vår");
  fill(m.admin_course_summary(), "Sex veckor.");
  fill(m.admin_course_start_date(), "2027-01-19");
  fill(m.admin_course_price_one_day({ unit: UNIT }), "960");
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({
    prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
    spotsPerSession: null,
    status: "draft",
    summary: { en: "Sex veckor.", sv: "Sex veckor." },
    title: { en: "Mammaträning vår", sv: "Mammaträning vår" },
    venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
    weeks: 6,
  });
});

test("picking a start date sets the weekday of a course with one class day", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
    onSave,
    testData: false,
  });

  expect(valueOf(m.admin_course_weekday())).toBe("2");
  // Sunday 17 January 2027.
  fill(m.admin_course_start_date(), "2027-01-17");
  expect(valueOf(m.admin_course_weekday())).toBe("7");
  expect(screen.queryByRole("status")).toBeNull();
});

test("a start date that isn't a class day is said plainly, with the fix one press away", async () => {
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
    onSave: saving(),
    testData: false,
  });

  fill(m.admin_course_start_date(), "2027-01-19");
  // The class is moved to Thursdays, while the course still starts on a Tuesday.
  fireEvent.change(screen.getByLabelText(m.admin_course_weekday()), { target: { value: "4" } });
  expect(screen.getByRole("status").textContent).toContain(
    m.admin_course_start_day_mismatch({ days: "torsdagar", weekday: "tisdag" }),
  );

  fireEvent.click(
    screen.getByRole("button", {
      name: m.admin_course_start_day_move({ date: "21 januari 2027" }),
    }),
  );
  expect(valueOf(m.admin_course_start_date())).toBe("2027-01-21");
  expect(screen.queryByRole("status")).toBeNull();

  // The other way round: keep the date, hold the class on that day.
  fill(m.admin_course_start_date(), "2027-01-19");
  fireEvent.change(screen.getByLabelText(m.admin_course_weekday()), { target: { value: "4" } });
  fireEvent.click(
    screen.getByRole("button", { name: m.admin_course_start_day_switch({ days: "tisdagar" }) }),
  );
  expect(valueOf(m.admin_course_weekday())).toBe("2");
  expect(screen.queryByRole("status")).toBeNull();
});

test("with several class days the start must be one of them, and saving says so too", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: SPRING_DRAFT,
    onSave,
    testData: false,
  });

  // Wednesday 20 January 2027; the course meets on Tuesdays and Thursdays.
  fill(m.admin_course_start_date(), "2027-01-20");
  expect(screen.getByRole("status").textContent).toContain("tisdagar och torsdagar");
  expect(
    screen.queryByRole("button", { name: m.admin_course_start_day_switch({ days: "onsdagar" }) }),
  ).toBeNull();
  save();
  expect(await screen.findByText(m.admin_validation_start_day())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();

  fireEvent.click(
    screen.getByRole("button", {
      name: m.admin_course_start_day_move({ date: "21 januari 2027" }),
    }),
  );
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
});

test("the end time follows the start time, and class days ask for a price per number of days a week", async () => {
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
    onSave: saving(),
    testData: false,
  });

  fill(m.admin_course_start_time(), "18:00");
  expect(valueOf(m.admin_course_end_time())).toBe("19:00");

  expect(screen.queryByLabelText(m.admin_course_price_days({ count: 2, unit: UNIT }))).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: m.admin_course_add_session() }));
  expect(screen.getAllByLabelText(m.admin_course_weekday())).toHaveLength(2);
  // The new day is one the course doesn't have yet.
  expect(
    screen
      .getAllByLabelText<HTMLSelectElement>(m.admin_course_weekday())
      .map((select) => select.value),
  ).toEqual(["2", "1"]);
  expect(screen.getByLabelText(m.admin_course_price_days({ count: 2, unit: UNIT }))).toBeTruthy();

  fireEvent.click(screen.getAllByRole("button", { name: m.admin_course_remove_session() })[1]!);
  expect(screen.queryByLabelText(m.admin_course_price_days({ count: 2, unit: UNIT }))).toBeNull();
  expect(screen.queryByRole("button", { name: m.admin_course_remove_session() })).toBeNull();
});

test("a single class asks for a date, a time and one price, and is saved as one week on that day", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "single", venue: MALMO_MUAY_THAI }),
    onSave,
    testData: false,
  });

  expect(screen.queryByLabelText(m.admin_course_weeks())).toBeNull();
  expect(screen.queryByLabelText(m.admin_course_weekday())).toBeNull();
  expect(screen.queryByRole("button", { name: m.admin_course_add_session() })).toBeNull();
  fill(m.admin_course_title(), "Mellandagspass");
  fill(m.admin_course_summary(), "En svettig timme.");
  // Tuesday 29 December 2026.
  fill(m.admin_course_date(), "2026-12-29");
  fill(m.admin_course_start_time(), "18:00");
  fill(m.admin_course_end_time(), "19:15");
  fill(m.admin_course_price_single({ unit: UNIT }), "150");
  expect(preview()).toContain("Tisdag 29 december 18:00–19:15");
  save();

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({
    prices: [{ amountSek: 150, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "19:15", startTime: "18:00", weekday: 2 }],
    startDate: "2026-12-29",
    weeks: 1,
  });

  // Switching to a round brings the weeks and the class days back.
  fireEvent.click(screen.getByLabelText(new RegExp(`^${m.admin_course_format_round()}`)));
  expect(screen.getByLabelText(m.admin_course_weeks())).toBeTruthy();
});

test("the preview shows the course as visitors will see it, as it is typed", async () => {
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
    onSave: saving(),
    testData: false,
  });

  expect(preview()).toBe(m.admin_course_preview_empty());
  fill(m.admin_course_title(), "Mammaträning vår");
  fill(m.admin_course_start_date(), "2027-01-19");
  fill(m.admin_course_spots(), "8");
  fill(m.admin_course_price_one_day({ unit: UNIT }), "960");
  for (const expected of [
    "Mammaträning vår",
    "Tisdagar 10:00–11:00",
    m.course_spots_left({ left: 8, total: 8 }),
    "19 januari 2027",
  ]) {
    expect(preview()).toContain(expected);
  }
  // Nothing in the preview leads anywhere.
  expect(document.querySelector("[data-course-preview] a")).toBeNull();
});

test("English is optional and tucked away, open when the course already has some", async () => {
  {
    using _view = await renderForm({
      bookingCount: 0,
      defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
      onSave: saving(),
      testData: false,
    });
    expect(screen.getByText(m.admin_course_english()).closest("details")?.open).toBe(false);
  }
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues(SPRING),
    onSave: saving(),
    testData: false,
  });
  expect(screen.getByText(m.admin_course_english()).closest("details")?.open).toBe(true);
  expect(valueOf(m.admin_course_title_en())).toBe(SPRING.title.en);
  expect(valueOf(m.admin_course_note_en_day({ days: "tisdagar" }))).toBe("Mums only");
});

test("a course with bookings warns before its days or price are changed", async () => {
  using _view = await renderForm({
    bookingCount: 3,
    defaultValues: courseFormValues(SPRING),
    onSave: saving(),
    testData: false,
  });

  expect(screen.getByRole("note").textContent).toBe(m.admin_course_has_bookings({ count: 3 }));
});

test("what the backend refuses shows above the button, and what was typed stays", async () => {
  const onSave = vi.fn<Save>().mockRejectedValue(new Error("Adressen används redan."));
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: SPRING_DRAFT,
    onSave,
    testData: false,
  });

  fill(m.admin_course_title(), "Ett nytt namn");
  save();

  expect((await screen.findByRole("alert")).textContent).toBe("Adressen används redan.");
  expect(valueOf(m.admin_course_title())).toBe("Ett nytt namn");
});

test("the test data button fills in a course that can be saved, without saving it, only where offered", async () => {
  const onSave = saving();
  {
    using _view = await renderForm({
      bookingCount: 0,
      defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
      onSave,
      testData: false,
    });
    expect(screen.queryByRole("button", { name: m.test_data_fill() })).toBeNull();
  }
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI }),
    onSave,
    testData: true,
  });

  fireEvent.click(screen.getByRole("button", { name: m.test_data_fill() }));
  await vi.waitFor(() => {
    expect(valueOf(m.admin_course_title())).toBe("Testkurs mammaträning");
  });
  expect(onSave).not.toHaveBeenCalled();
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0].sessions.map((session) => session.weekday)).toEqual([2, 4]);
});

test("saving a live course asks first: cancel keeps the edits, confirm saves once", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 3,
    defaultValues: courseFormValues(SPRING),
    onSave,
    testData: false,
  });

  fill(m.admin_course_title(), "Mammaträning våren 2027");
  save();
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain(m.admin_live_save_title());
  expect(dialog.textContent).toContain(m.admin_live_save_description());
  expect(dialog.textContent).toContain(m.admin_live_save_booked({ count: 3 }));

  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_live_save_cancel() }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(onSave).not.toHaveBeenCalled();
  expect(valueOf(m.admin_course_title())).toBe("Mammaträning våren 2027");

  save();
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: m.admin_live_save_confirm(),
    }),
  );
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0].title.sv).toBe("Mammaträning våren 2027");
});

test("a failed save's error stays after asking again and cancelling", async () => {
  const onSave = vi.fn<Save>().mockRejectedValue(new Error("Adressen används redan."));
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: SPRING_LIVE,
    onSave,
    testData: false,
  });

  fill(m.admin_course_title(), "Ett nytt namn");
  save();
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: m.admin_live_save_confirm(),
    }),
  );
  expect((await screen.findByRole("alert")).textContent).toBe("Adressen används redan.");

  save();
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: m.admin_live_save_cancel(),
    }),
  );
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(onSave).toHaveBeenCalledOnce();
  expect(screen.getByRole("alert").textContent).toBe("Adressen används redan.");
});

test("a full course asks too, without a booking line when nobody has booked", async () => {
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: { ...courseFormValues(SPRING), status: "full" },
    onSave: saving(),
    testData: false,
  });

  save();
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).not.toContain(m.admin_live_save_booked({ count: 0 }));
});

test("drafts, closed courses and new courses save straight away, without the question", async () => {
  for (const defaultValues of [
    SPRING_DRAFT,
    { ...courseFormValues(SPRING), status: "closed" } satisfies CourseFormValues,
    // A copy of a live course starts as a draft; it only needs its start date.
    { ...copiedCourseFormValues(SPRING), startDate: SPRING.startDate },
  ]) {
    const onSave = saving();
    using _view = await renderForm({ bookingCount: 0, defaultValues, onSave, testData: false });

    save();
    await vi.waitFor(() => {
      expect(onSave).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  }
});

test("a live course with a problem shows it on its input and never asks", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues(SPRING),
    onSave,
    testData: false,
  });

  fill(m.admin_course_title(), "");
  save();

  expect(await screen.findByText(m.admin_validation_required())).toBeTruthy();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(onSave).not.toHaveBeenCalled();
});

/** The live course with an edit, waiting on the question its save asks. */
async function askToSaveLiveEdit() {
  const onSave = saving();
  const view = await renderForm({
    bookingCount: 0,
    defaultValues: SPRING_LIVE,
    onSave,
    testData: false,
  });
  fill(m.admin_course_title(), "Mammaträning våren 2027");
  save();
  const question = await screen.findByRole("alertdialog");
  return Object.assign(view, { onSave, question });
}

function discardPrompt() {
  return screen
    .queryAllByRole("alertdialog")
    .find((dialog) => dialog.textContent?.includes(m.form_discard_title()));
}

test("after cancelling the question, leaving the page still asks before dropping the edits", async () => {
  using view = await askToSaveLiveEdit();

  fireEvent.click(within(view.question).getByRole("button", { name: m.admin_live_save_cancel() }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  void view.router.navigate({ to: "/admin/courses" });

  await vi.waitFor(() => {
    expect(discardPrompt()).toBeTruthy();
  });
  expect(view.router.state.location.pathname).toBe("/");
  expect(view.onSave).not.toHaveBeenCalled();
});

test("while the question is open nothing is saving yet, and leaving asks before dropping the edits", async () => {
  using view = await askToSaveLiveEdit();

  const button = screen.getByRole("button", { name: new RegExp(m.admin_save_course()) });
  expect(button.getAttribute("aria-busy")).not.toBe("true");
  expect(button.hasAttribute("disabled")).toBe(false);
  void view.router.navigate({ to: "/admin/courses" });

  await vi.waitFor(() => {
    expect(discardPrompt()).toBeTruthy();
  });
  expect(view.router.state.location.pathname).toBe("/");
  expect(view.onSave).not.toHaveBeenCalled();
});

test("switching language keeps an edited course's fields and asks nothing", async () => {
  using _cookie = {
    [Symbol.dispose]: () => {
      document.cookie = `${cookieName}=; path=/; max-age=0`;
    },
  } satisfies Disposable;
  using view = await renderWithRouter(
    <>
      <LocaleSwitcher />
      <CourseFormView
        bookingCount={0}
        defaultValues={SPRING_LIVE}
        draftKey={null}
        locale="sv"
        onSave={saving()}
        priceVat={null}
        submitLabel={m.admin_save_course()}
        testData={false}
      />
    </>,
  );
  const title = screen.getByLabelText<HTMLInputElement>(m.admin_course_title());
  fireEvent.change(title, { target: { value: "Mammaträning våren 2027" } });

  fireEvent.click(screen.getByRole("link", { name: "Byt språk till English" }));

  await vi.waitFor(() => {
    expect(view.router.state.location.search).toEqual({ lang: "en" });
  });
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(title.isConnected).toBe(true);
  expect(title.value).toBe("Mammaträning våren 2027");
  // Leaving the page would still drop them, so that asks.
  void view.router.navigate({ to: "/admin/courses" });
  expect(await screen.findByRole("alertdialog")).toBeTruthy();
});

test("a new course keeps a draft: filled back in with a note, and Börja om empties the form", async () => {
  const blank = blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI });
  sessionStorage.setItem(
    "form-draft:course:new",
    JSON.stringify({
      savedAt: Date.now(),
      values: { titleEn: "Postnatal training", titleSv: "Mammaträning hösten 2027" },
    }),
  );
  using view = await renderWithRouter(
    <CourseFormView
      bookingCount={0}
      defaultValues={blank}
      draftKey="course:new"
      locale="sv"
      onSave={saving()}
      priceVat={null}
      submitLabel={m.admin_create_course()}
      testData={false}
    />,
  );
  const title = () => screen.getByLabelText<HTMLInputElement>(m.admin_course_title()).value;
  await vi.waitFor(() => {
    expect(title()).toBe("Mammaträning hösten 2027");
  });
  expect(screen.getByRole("status").textContent).toContain(m.form_draft_restored());
  // The English it holds shows, open.
  expect(screen.getByText(m.admin_course_english()).closest("details")?.open).toBe(true);
  // A draft never asks before the page is left.
  await view.router.navigate({ to: "/admin/courses" });
  expect(discardPrompt()).toBeUndefined();

  fireEvent.click(screen.getByRole("button", { name: m.form_draft_start_over() }));
  await vi.waitFor(() => {
    expect(title()).toBe(blank.titleSv);
  });
  expect(screen.queryByText(m.form_draft_restored())).toBeNull();
  expect(sessionStorage.getItem("form-draft:course:new")).toBeNull();
});

async function renderWithVat(priceVat: SellerVat | null) {
  return await renderWithRouter(
    <CourseFormView
      bookingCount={0}
      defaultValues={SPRING_LIVE}
      draftKey={null}
      locale="sv"
      onSave={saving()}
      priceVat={priceVat}
      submitLabel={m.admin_save_course()}
      testData={false}
    />,
  );
}

function vatHint() {
  return document.querySelector("[data-price-vat-hint]");
}

test("VAT-registered: every price says it includes VAT at the seller's rate", async () => {
  using _view = await renderWithVat({ ratePercent: 6, registered: true });

  expect(screen.getByLabelText("Pris för 1 dag i veckan (kr, inkl. 6% moms)")).toBeTruthy();
  expect(screen.getByLabelText("Pris för 2 dagar i veckan (kr, inkl. 6% moms)")).toBeTruthy();
  expect(vatHint()).toBeNull();
});

test("not VAT-registered: the prices are plain kronor, and a hint says no VAT is added", async () => {
  using _view = await renderWithVat({ registered: false });

  expect(screen.getByLabelText("Pris för 1 dag i veckan (kr)")).toBeTruthy();
  expect(screen.getByLabelText("Pris för 2 dagar i veckan (kr)")).toBeTruthy();
  expect(vatHint()?.textContent).toBe("Ingen moms – du är inte momsregistrerad.");
  expect(vatHint()?.querySelector("a")).toBeNull();
});

test("before the seller details are saved, the prices include any VAT and the hint links to settings", async () => {
  using _view = await renderWithVat(null);

  expect(screen.getByLabelText("Pris för 1 dag i veckan (kr, inkl. eventuell moms)")).toBeTruthy();
  expect(
    screen.getByLabelText("Pris för 2 dagar i veckan (kr, inkl. eventuell moms)"),
  ).toBeTruthy();
  expect(vatHint()?.textContent).toContain(m.admin_course_price_vat_unknown());
  const link = screen.getByRole("link", { name: m.admin_course_price_vat_link() });
  expect(vatHint()?.contains(link)).toBe(true);
  expect(link.getAttribute("href")).toBe("/admin/settings");
});
