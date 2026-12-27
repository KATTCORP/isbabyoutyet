// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { CourseSummary } from "@/components/admin/course-summary";
import type { AdminBooking } from "@/lib/admin-bookings";
import { m } from "@/paraglide/messages";
import { adminBooking, adminCourse, bookingId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

const COURSE = adminCourse({
  sessions: [
    { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
    { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
  ],
});

const ANNA = adminBooking({});

function named(name: string, overrides: Partial<AdminBooking>) {
  return adminBooking({
    id: bookingId(name),
    participant: { ...ANNA.participant, name },
    reference: name.toUpperCase(),
    ...overrides,
  });
}

const BEA_PAID = named("Bea", {
  details: { babyAge: null, health: "", instagramHandle: null },
  sessionIds: ["thu"],
  status: "paid",
});
const CIA_CANCELLED = named("Cia", {
  details: { babyAge: null, health: "Ont i knät", instagramHandle: null },
  status: "cancelled",
});

async function renderSummary(bookings: ReadonlyArray<AdminBooking>) {
  return await renderWithRouter(
    <CourseSummary
      bookings={bookings}
      course={COURSE}
      locale="sv"
      spots={[
        { id: "tue", spotsLeft: 7 },
        { id: "thu", spotsLeft: 0 },
      ]}
    />,
  );
}

function day(id: string) {
  return document.querySelector(`[data-day="${id}"]`)?.textContent;
}

function participants() {
  return Array.from(document.querySelectorAll("[data-participant]"), (row) => row.textContent);
}

test("each day says how many are booked and the places left, and the counts lead to those bookings", async () => {
  using _view = await renderSummary([CIA_CANCELLED, BEA_PAID, ANNA]);

  expect(day("tue")).toContain("1 bokade · 7 av 8 platser kvar");
  expect(day("thu")).toContain("2 bokade · Fullbokad");
  const links = screen
    .getAllByRole("link")
    .filter((link) => link.closest("[data-participants]") === null)
    .map((link) => [link.textContent, link.getAttribute("href")]);
  expect(links).toEqual([
    ["Alla bokningar (3)", "/admin/bookings?course=course-mamma"],
    ["Obetalda (1)", "/admin/bookings?course=course-mamma&status=booked"],
    ["Betalda (1)", "/admin/bookings?course=course-mamma&status=paid"],
    ["Avbokade (1)", "/admin/bookings?course=course-mamma&status=cancelled"],
  ]);
});

test("a booking let in for free has its own count and badge, and is coming like a paid one", async () => {
  const dora = named("Dora", { sessionIds: ["tue"], status: "free" });
  using _view = await renderSummary([dora, BEA_PAID, ANNA]);

  expect(screen.getByRole("link", { name: "Gratis (1)" }).getAttribute("href")).toBe(
    "/admin/bookings?course=course-mamma&status=free",
  );
  expect(participants().some((row) => row?.includes("Dora"))).toBe(true);
});

test("who is coming is listed by name with health, days and the baby's age, without the cancelled", async () => {
  using _view = await renderSummary([CIA_CANCELLED, BEA_PAID, ANNA]);

  expect(participants()).toEqual([
    "Anna AnderssonTisdagar, torsdagar · Bebis: 4 månaderLite ont i axeln",
    "BeaTorsdagar",
  ]);
  expect(document.body.textContent).toContain(m.admin_course_participants({ count: 2 }));
  expect(document.body.textContent).toContain(m.admin_course_participants_notes({ count: 1 }));
  expect(document.body.textContent).not.toContain("Ont i knät");
  // Back from there leads to this course's bookings.
  expect(screen.getByRole("link", { name: "Bea" }).getAttribute("href")).toBe(
    "/admin/bookings/BEA?course=course-mamma",
  );
});

test("a long list of participants starts folded", async () => {
  const many = Array.from({ length: 7 }, (_, index) => named(`Deltagare ${index}`, {}));
  const list = () => document.querySelector<HTMLDetailsElement>("[data-participants]");
  {
    using _view = await renderSummary(many.slice(1));
    expect(list()?.open).toBe(true);
  }
  using _view = await renderSummary(many);
  expect(list()?.open).toBe(false);
});

test("a course nobody has booked has its days and one line, nothing more", async () => {
  using _view = await renderSummary([]);

  expect(day("tue")).toContain("0 bokade");
  expect(screen.getByText(m.admin_bookings_course_empty_body())).toBeTruthy();
  expect(screen.queryAllByRole("link")).toEqual([]);
  expect(document.querySelector("[data-participants]")).toBeNull();
});
