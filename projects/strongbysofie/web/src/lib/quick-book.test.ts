import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { quickBook } from "@/lib/quick-book";

const [mammaSpring] = PLACEHOLDER_COURSES;

function openCourse(id: string): PublicCourse {
  if (!mammaSpring) {
    throw new Error("missing placeholder course");
  }
  return { ...mammaSpring, id, status: "open" };
}

test("lists only the courses you can book", () => {
  const listed = quickBook(PLACEHOLDER_COURSES);

  expect(listed.courses.map((course) => course.status)).toEqual(["open", "open"]);
  expect(listed.hasMore).toBe(false);
});

test("holds three courses and says when more are open", () => {
  const four = ["a", "b", "c", "d"].map(openCourse);

  expect(quickBook(four.slice(0, 3)).hasMore).toBe(false);
  expect(quickBook(four).courses.map((course) => course.id)).toEqual(["a", "b", "c"]);
  expect(quickBook(four).hasMore).toBe(true);
});

test("is empty when nothing is open", () => {
  expect(quickBook([])).toEqual({ courses: [], hasMore: false });
});
