import { isNotFound } from "@tanstack/react-router";
import { ConvexError } from "convex/values";
import { expect, test } from "vitest";

import { notFoundIfMissing } from "@/lib/not-found";

function thrown(run: () => never) {
  try {
    run();
  } catch (error) {
    return error;
  }
  return null;
}

test("a missing row, thrown as is or wrapped by the query reader, is a 404", () => {
  const missing = new ConvexError({ code: "NOT_FOUND", message: "No such sessions row." });
  expect(isNotFound(thrown(() => notFoundIfMissing(missing)))).toBe(true);
  expect(
    isNotFound(thrown(() => notFoundIfMissing(new Error("wrapped", { cause: missing })))),
  ).toBe(true);
});

test("anything else is rethrown", () => {
  const forbidden = new ConvexError({ code: "FORBIDDEN", message: "Not yours." });
  expect(thrown(() => notFoundIfMissing(forbidden))).toBe(forbidden);
  const network = new Error("offline");
  expect(thrown(() => notFoundIfMissing(network))).toBe(network);
});
