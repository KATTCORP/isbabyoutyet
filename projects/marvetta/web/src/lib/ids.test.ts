import { expect, test } from "vitest";

import { isConvexId } from "@/lib/ids";

test("only id-shaped URL segments pass as ids", () => {
  expect(isConvexId<"studios">("k9733kb3grtzn9edt2abyr4ev18m5v5r")).toBe(true);
  expect(isConvexId<"studios">("")).toBe(false);
  expect(isConvexId<"studios">("../etc")).toBe(false);
  expect(isConvexId<"studios">("x".repeat(65))).toBe(false);
});
