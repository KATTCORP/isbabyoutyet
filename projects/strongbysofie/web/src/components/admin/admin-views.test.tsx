// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { NotAdminView } from "@/components/admin/admin-shell";
import type { SignOutControl } from "@/components/admin/admin-shell";
import { AdminCourseListView } from "@/components/admin/course-list-view";
import type { AdminCourseSummary } from "@/components/admin/course-list-view";
import { DeleteCourseButton } from "@/components/admin/delete-course-button";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function course(overrides: Partial<AdminCourseSummary>): AdminCourseSummary {
  return {
    _id: "course-1",
    kind: "mammatraning",
    slug: "mammatraning-var-2027",
    startDate: "2027-01-19",
    status: "open",
    title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    weeks: 6,
    ...overrides,
  };
}

test("the admin list shows every course with its status, linking to its editor", async () => {
  using _view = await renderWithRouter(
    <AdminCourseListView
      courses={[
        course({}),
        course({ _id: "course-2", status: "draft", title: { en: "Draft", sv: "Utkast-kurs" } }),
      ]}
      locale="sv"
    />,
  );

  expect(screen.getByRole("link", { name: /Mammaträning vår/ }).getAttribute("href")).toBe(
    "/admin/courses/course-1",
  );
  expect(screen.getByText(m.admin_status_open())).toBeTruthy();
  expect(screen.getByText(m.admin_status_draft())).toBeTruthy();
  expect(screen.getByRole("link", { name: m.admin_new_course() }).getAttribute("href")).toBe(
    "/admin/courses/new",
  );
});

test("with no courses, the admin list says so", async () => {
  using _view = await renderWithRouter(<AdminCourseListView courses={[]} locale="sv" />);

  expect(screen.getByText(m.admin_courses_empty())).toBeTruthy();
});

test("a signed-in non-admin is told so and can sign out", async () => {
  const signOut: SignOutControl = { onSignOut: vi.fn<() => void>(), signingOut: false };
  using _view = await renderWithRouter(
    <NotAdminView email="deltagare@example.com" signOut={signOut} />,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.admin_not_admin_title());
  expect(screen.getByText(m.admin_not_admin_body({ email: "deltagare@example.com" }))).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.admin_sign_out() }));
  expect(signOut.onSignOut).toHaveBeenCalledOnce();
});

test("deleting a course asks first", async () => {
  const onDelete = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <DeleteCourseButton onDelete={onDelete} title="Tjejträning" />,
  );

  fireEvent.click(screen.getByRole("button", { name: m.admin_delete_course() }));
  expect(await screen.findByText(m.admin_delete_title({ title: "Tjejträning" }))).toBeTruthy();
  expect(onDelete).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: m.admin_delete_confirm() }));
  await vi.waitFor(() => {
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
