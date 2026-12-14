import { ConvexError } from "convex/values";
import { expect, test } from "vitest";

import { courseErrorMessage } from "@/lib/course-errors";
import { m } from "@/paraglide/messages";

test("a rejected course reads as each problem's message", () => {
  const error = new ConvexError({
    code: "COURSE_REJECTED",
    problems: ["SLUG_TAKEN", "PRICES_EMPTY"],
  });

  expect(courseErrorMessage({ error, fallback: "fallback" })).toBe(
    `${m.admin_problem_slug_taken()} ${m.admin_problem_prices_empty()}`,
  );
});

test("a deleted course says so; anything else gets the fallback", () => {
  expect(
    courseErrorMessage({ error: new ConvexError({ code: "COURSE_NOT_FOUND" }), fallback: "x" }),
  ).toBe(m.admin_course_not_found());
  expect(courseErrorMessage({ error: new Error("Not authorized"), fallback: "x" })).toBe("x");
  expect(courseErrorMessage({ error: new ConvexError({ code: "OTHER" }), fallback: "x" })).toBe(
    "x",
  );
});
