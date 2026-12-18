import { ConvexError } from "convex/values";
import { expect, test } from "vitest";

import { classCancellationErrorMessage } from "@/lib/admin-errors";
import { m } from "@/paraglide/messages";

test("each reason classCancellations.cancel refuses is said in words, and anything else as unknown", () => {
  expect(classCancellationErrorMessage(new ConvexError({ code: "CLASS_STARTED" }))).toBe(
    m.admin_class_error_started(),
  );
  expect(classCancellationErrorMessage(new ConvexError({ code: "COURSE_NOT_PUBLIC" }))).toBe(
    m.admin_class_error_draft(),
  );
  expect(classCancellationErrorMessage(new ConvexError({ code: "SOMETHING_ELSE" }))).toBe(
    m.admin_class_error_unknown(),
  );
  expect(classCancellationErrorMessage(new Error("Not authorized"))).toBe(
    m.admin_class_error_unknown(),
  );
});
