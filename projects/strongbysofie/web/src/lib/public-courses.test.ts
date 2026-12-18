import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { bookableFirst, closedOnceEnded } from "@/lib/public-courses";

test("open courses come before full and finished ones, earliest first within each", () => {
  const [mammaSpring, tjejSpring, mammaAutumnFull] = PLACEHOLDER_COURSES;
  if (!mammaSpring || !tjejSpring || !mammaAutumnFull) {
    throw new Error("missing placeholder courses");
  }
  const finished: PublicCourse = { ...mammaSpring, id: "finished", status: "closed" };
  const byStartDate = [mammaAutumnFull, finished, tjejSpring, mammaSpring];

  expect(bookableFirst(byStartDate).map((course) => course.id)).toEqual([
    tjejSpring.id,
    mammaSpring.id,
    mammaAutumnFull.id,
    finished.id,
  ]);
});

test("a course is closed from the day after its last class, and bookable until then", () => {
  // Tuesdays and Thursdays for six weeks from 19 January 2027: the last class is on 25 February.
  const mamma = PLACEHOLDER_COURSES.find((course) => course.slug === "mammatraning-var-2027");
  if (!mamma) {
    throw new Error("missing the spring mammaträning placeholder");
  }
  const full: PublicCourse = { ...mamma, status: "full" };

  // Started, not ended: late joiners can still book.
  expect(closedOnceEnded(mamma, "2027-02-01")).toBe(mamma);
  expect(closedOnceEnded(mamma, "2027-02-25")).toBe(mamma);
  expect(closedOnceEnded(mamma, "2027-02-26")).toEqual({ ...mamma, status: "closed" });
  expect(closedOnceEnded(full, "2027-02-26").status).toBe("closed");
});
