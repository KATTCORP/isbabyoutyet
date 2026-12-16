import { expect, test } from "vitest";

import { isConvexId } from "@/lib/ids";

test("only Convex-shaped URL segments pass as ids", () => {
  expect(isConvexId<"studios">("k9733kb3grtzn9edt2abyr4ev18m5v5r")).toBe(true);
  expect(isConvexId<"studios">("")).toBe(false);
  expect(isConvexId<"studios">("../etc")).toBe(false);
  expect(isConvexId<"studios">("x".repeat(65))).toBe(false);
  // A mistyped address in the manage app: a word, not an id.
  expect(isConvexId<"studios">("clients")).toBe(false);
  // Letters Convex never uses (i, l, o, u), and capitals.
  expect(isConvexId<"studios">("k9733kb3grtzn9edt2abyr4ev18m5v5i")).toBe(false);
  expect(isConvexId<"studios">("K9733KB3GRTZN9EDT2ABYR4EV18M5V5R")).toBe(false);
});
