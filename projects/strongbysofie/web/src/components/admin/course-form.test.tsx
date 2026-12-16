// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { CourseFormView, courseFormValues } from "@/components/admin/course-form";
import type { CourseInput } from "@/components/admin/course-form";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function onSaveSpy() {
  return vi.fn<(course: CourseInput) => Promise<void>>().mockResolvedValue(undefined);
}

const SPRING = PLACEHOLDER_COURSES[0];

test("editing a course saves every field back in the shape Convex takes", async () => {
  if (!SPRING) {
    throw new Error("expected a placeholder course");
  }
  const onSave = onSaveSpy();
  using _view = await renderWithRouter(
    <CourseFormView
      defaultValues={courseFormValues({ ...SPRING, status: SPRING.status })}
      onSave={onSave}
      submitLabel={m.admin_save_course()}
    />,
  );

  fill(m.admin_course_title_sv(), "Mammaträning våren 2027");
  fireEvent.change(screen.getByLabelText(m.admin_course_status()), { target: { value: "full" } });
  fireEvent.click(screen.getByRole("button", { name: m.admin_save_course() }));

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  const { id: _id, ...fields } = SPRING;
  expect(onSave.mock.calls[0]?.[0]).toStrictEqual({
    ...fields,
    // The places left on each day are counted by the backend, never saved.
    sessions: SPRING.sessions.map(({ spotsLeft: _spotsLeft, ...session }) => session),
    status: "full",
    title: { en: SPRING.title.en, sv: "Mammaträning våren 2027" },
  });
});

test("a new course starts as a draft and needs its texts, slug and date", async () => {
  const onSave = onSaveSpy();
  using _view = await renderWithRouter(
    <CourseFormView
      defaultValues={courseFormValues(null)}
      onSave={onSave}
      submitLabel={m.admin_create_course()}
    />,
  );

  expect(screen.getByLabelText<HTMLSelectElement>(m.admin_course_status()).value).toBe("draft");
  fireEvent.click(screen.getByRole("button", { name: m.admin_create_course() }));

  expect((await screen.findAllByText(m.admin_validation_required())).length).toBeGreaterThan(0);
  expect(screen.getByText(m.admin_problem_slug_invalid())).toBeTruthy();
  expect(screen.getByText(m.admin_problem_start_date_invalid())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
});

test("session rows can be added and need HH:MM times with the end after the start", async () => {
  using _view = await renderWithRouter(
    <CourseFormView
      defaultValues={courseFormValues(null)}
      onSave={onSaveSpy()}
      submitLabel={m.admin_create_course()}
    />,
  );

  expect(screen.getAllByLabelText(m.admin_course_weekday())).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: m.admin_course_add_session() }));
  expect(screen.getAllByLabelText(m.admin_course_weekday())).toHaveLength(2);

  const [firstEnd] = screen.getAllByLabelText(m.admin_course_end_time());
  if (!firstEnd) {
    throw new Error("expected a session row");
  }
  fireEvent.change(firstEnd, { target: { value: "9:00" } });
  fireEvent.click(screen.getByRole("button", { name: m.admin_create_course() }));

  expect(await screen.findByText(m.admin_validation_time())).toBeTruthy();
});
