// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { CourseFormView } from "@/components/admin/course-form";
import { blankCourseFormValues, courseFormValues } from "@/lib/course-form";
import type { CourseFormValues, CourseInput, FormCourse, VenueOption } from "@/lib/course-form";
import { m } from "@/paraglide/messages";
import { venueId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

type Save = (course: CourseInput) => Promise<void>;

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
  venues: ReadonlyArray<VenueOption>;
}) {
  return await renderWithRouter(
    <CourseFormView
      bookingCount={opts.bookingCount}
      defaultValues={opts.defaultValues}
      locale="sv"
      onSave={opts.onSave}
      submitLabel={m.admin_save_course()}
      testData={opts.testData}
      venues={opts.venues}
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

/** Malmö Muay Thai, the default venue: where every course is. */
const GYM: VenueOption = {
  _id: venueId("venue-gym"),
  address: "Barkgatan 9",
  city: "Malmö",
  isDefault: true,
  name: "Malmö Muay Thai",
};

/** A second place, for outdoor classes. */
const PARK: VenueOption = {
  _id: venueId("venue-park"),
  address: "Pildammsvägen 1",
  city: "Malmö",
  isDefault: false,
  name: "Pildammsparken",
};

/** A public course as admin reads it: at Malmö Muay Thai, by id. */
function atGym(course: PublicCourse): FormCourse {
  const { venue: _venue, ...fields } = course;
  return { ...fields, venueId: GYM._id };
}

/** The spring mammaträning: Tuesdays and Thursdays from Tuesday 19 January 2027. */
const SPRING_COURSE = PLACEHOLDER_COURSES[0];
if (!SPRING_COURSE) {
  throw new Error("expected a placeholder course");
}
const SPRING = atGym(SPRING_COURSE);

test("editing a course saves every field in the shape Convex takes, without an address", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues(SPRING),
    onSave,
    testData: false,
    venues: [GYM],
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
  const { id: _id, slug: _slug, venue: _venue, ...fields } = SPRING_COURSE;
  expect(onSave.mock.calls[0]?.[0]).toStrictEqual({
    ...fields,
    sessions: SPRING_COURSE.sessions.map(({ spotsLeft: _spotsLeft, ...session }) => session),
    spotsPerSession: 10,
    status: "full",
    title: { en: SPRING.title.en, sv: "Mammaträning våren 2027" },
    venueId: GYM._id,
  });
});

test("a new course needs only Swedish: a name, a description, a date and a price", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues("round"),
    onSave,
    testData: false,
    venues: [GYM],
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
  fill(m.admin_course_price_one_day(), "960");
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
    // The default venue, which the backend resolves.
    venueId: null,
    weeks: 6,
  });
});

test("picking a start date sets the weekday of a course with one class day", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues("round"),
    onSave,
    testData: false,
    venues: [GYM],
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
    defaultValues: blankCourseFormValues("round"),
    onSave: saving(),
    testData: false,
    venues: [GYM],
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
    defaultValues: courseFormValues(SPRING),
    onSave,
    testData: false,
    venues: [GYM],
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
    defaultValues: blankCourseFormValues("round"),
    onSave: saving(),
    testData: false,
    venues: [GYM],
  });

  fill(m.admin_course_start_time(), "18:00");
  expect(valueOf(m.admin_course_end_time())).toBe("19:00");

  expect(screen.queryByLabelText(m.admin_course_price_days({ count: 2 }))).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: m.admin_course_add_session() }));
  expect(screen.getAllByLabelText(m.admin_course_weekday())).toHaveLength(2);
  // The new day is one the course doesn't have yet.
  expect(
    screen
      .getAllByLabelText<HTMLSelectElement>(m.admin_course_weekday())
      .map((select) => select.value),
  ).toEqual(["2", "1"]);
  expect(screen.getByLabelText(m.admin_course_price_days({ count: 2 }))).toBeTruthy();

  fireEvent.click(screen.getAllByRole("button", { name: m.admin_course_remove_session() })[1]!);
  expect(screen.queryByLabelText(m.admin_course_price_days({ count: 2 }))).toBeNull();
  expect(screen.queryByRole("button", { name: m.admin_course_remove_session() })).toBeNull();
});

test("a single class asks for a date, a time and one price, and is saved as one week on that day", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues("single"),
    onSave,
    testData: false,
    venues: [GYM],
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
  fill(m.admin_course_price_single(), "150");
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
    defaultValues: blankCourseFormValues("round"),
    onSave: saving(),
    testData: false,
    venues: [GYM],
  });

  expect(preview()).toBe(m.admin_course_preview_empty());
  fill(m.admin_course_title(), "Mammaträning vår");
  fill(m.admin_course_start_date(), "2027-01-19");
  fill(m.admin_course_spots(), "8");
  fill(m.admin_course_price_one_day(), "960");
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
      defaultValues: blankCourseFormValues("round"),
      onSave: saving(),
      testData: false,
      venues: [GYM],
    });
    expect(screen.getByText(m.admin_course_english()).closest("details")?.open).toBe(false);
  }
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues(SPRING),
    onSave: saving(),
    testData: false,
    venues: [GYM],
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
    venues: [GYM],
  });

  expect(screen.getByRole("note").textContent).toBe(m.admin_course_has_bookings({ count: 3 }));
});

test("what the backend refuses shows above the button, and what was typed stays", async () => {
  const onSave = vi.fn<Save>().mockRejectedValue(new Error("Adressen används redan."));
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues(SPRING),
    onSave,
    testData: false,
    venues: [GYM],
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
      defaultValues: blankCourseFormValues("round"),
      onSave,
      testData: false,
      venues: [GYM],
    });
    expect(screen.queryByRole("button", { name: m.test_data_fill() })).toBeNull();
  }
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues("round"),
    onSave,
    testData: true,
    venues: [GYM],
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

test("with one venue the form shows it as text, asks for nothing, and the course is saved there", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues(SPRING),
    onSave,
    testData: false,
    venues: [GYM],
  });

  const venue = document.querySelector("[data-venue-only]")?.textContent ?? "";
  expect(venue).toContain("Malmö Muay Thai");
  expect(venue).toContain("Barkgatan 9, Malmö");
  expect(screen.queryByLabelText(m.admin_course_venue_select())).toBeNull();
  expect(screen.queryByLabelText(m.admin_course_venue_name())).toBeNull();
  expect(preview()).toContain("Barkgatan 9");

  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({ venueId: GYM._id });
});

test("with several venues a select starts at the default for a new course, and saves the one picked", async () => {
  const onSave = saving();
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues("round"),
    onSave,
    testData: false,
    venues: [GYM, PARK],
  });

  const select = screen.getByLabelText<HTMLSelectElement>(m.admin_course_venue_select());
  expect(select.value).toBe(GYM._id);
  expect(select.selectedOptions[0]?.textContent).toBe(
    m.admin_course_venue_default_option({ venue: "Malmö Muay Thai, Barkgatan 9, Malmö" }),
  );
  fireEvent.change(select, { target: { value: PARK._id } });
  fill(m.admin_course_title(), "Mammaträning i parken");
  fill(m.admin_course_summary(), "Sex veckor utomhus.");
  fill(m.admin_course_start_date(), "2027-05-04");
  fill(m.admin_course_price_one_day(), "960");
  expect(preview()).toContain("Pildammsparken");

  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({ venueId: PARK._id });
});

test("an existing course's select starts at its own venue", async () => {
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: courseFormValues({ ...SPRING, venueId: PARK._id }),
    onSave: saving(),
    testData: false,
    venues: [GYM, PARK],
  });

  expect(screen.getByLabelText<HTMLSelectElement>(m.admin_course_venue_select()).value).toBe(
    PARK._id,
  );
});

test("without a venue the form says to add one first", async () => {
  using _view = await renderForm({
    bookingCount: 0,
    defaultValues: blankCourseFormValues("round"),
    onSave: saving(),
    testData: false,
    venues: [],
  });

  expect(document.querySelector("[data-venue-missing]")?.textContent).toContain(
    m.admin_course_venue_none(),
  );
});
