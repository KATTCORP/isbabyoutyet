import { ConvexError } from "convex/values";
import { expect, test } from "vitest";

import { studioErrorCode, studioErrorMessage, withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

test("a studio function's error code becomes the coach's message", () => {
  const error = new ConvexError({ code: "HANDLE_TAKEN", message: "Taken." });
  expect(studioErrorCode(error)).toBe("HANDLE_TAKEN");
  expect(studioErrorMessage(error)).toBe(m.error_handle_taken());
});

test("anything else gets the generic message", () => {
  expect(studioErrorCode(new Error("network"))).toBeNull();
  expect(studioErrorCode(new ConvexError({ code: "SOMETHING_NEW", message: "?" }))).toBeNull();
  expect(studioErrorMessage("boom")).toBe(m.form_submit_failed());
});

test("withStudioErrors passes results through and rethrows a readable error", async () => {
  await expect(withStudioErrors(async () => 42)).resolves.toBe(42);
  const cause = new ConvexError({ code: "SESSION_FULL", message: "Full." });
  const failed = withStudioErrors(async () => {
    throw cause;
  });
  await expect(failed).rejects.toThrow(m.error_session_full());
  await expect(failed).rejects.toMatchObject({ cause });
});
