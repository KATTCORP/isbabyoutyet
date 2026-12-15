import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { bookableFirst } from "@/lib/public-courses";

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
