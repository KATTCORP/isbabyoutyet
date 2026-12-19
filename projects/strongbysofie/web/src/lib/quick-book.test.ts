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

test("lists up to six open courses whole, so the link never hides just one", () => {
  const six = ["a", "b", "c", "d", "e", "f"].map(openCourse);

  expect(quickBook(six.slice(0, 4))).toEqual({ courses: six.slice(0, 4), hasMore: false });
  expect(quickBook(six)).toEqual({ courses: six, hasMore: false });
});

test("holds five courses and says when more are open", () => {
  const seven = ["a", "b", "c", "d", "e", "f", "g"].map(openCourse);
  const listed = quickBook(seven);

  expect(listed.courses.map((course) => course.id)).toEqual(["a", "b", "c", "d", "e"]);
  expect(listed.hasMore).toBe(true);
});

test("is empty when nothing is open", () => {
  expect(quickBook([])).toEqual({ courses: [], hasMore: false });
});
