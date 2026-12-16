import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { RESERVED_HANDLES } from "@marvetta/backend/src/handles";
import { expect, test } from "vitest";

import { routeTree } from "@/routeTree.gen";

/** The first segment of every route's path. */
function firstSegments(): Array<string> {
  const router = createRouter({
    // SAFETY: matching paths reads no route context; no loader runs here.
    context: undefined as never,
    history: createMemoryHistory(),
    routeTree,
  });
  return Object.values(router.routesByPath).map((route) => route.fullPath.split("/")[1] ?? "");
}

/** The first segment of every route path, apart from the studio catch-all. */
function topLevelSegments(): Array<string> {
  const segments = firstSegments().filter((segment) => segment !== "" && !segment.startsWith("$"));
  return [...new Set(segments)].toSorted();
}

test("every top-level route is a reserved handle, so no studio can shadow it", () => {
  const reserved: ReadonlySet<string> = new Set(RESERVED_HANDLES);
  const segments = topLevelSegments();
  expect(segments).toContain("studio");
  expect(segments.filter((segment) => !reserved.has(segment))).toEqual([]);
});

test("the studio site is the only top-level catch-all", () => {
  const dynamic = firstSegments().filter((segment) => segment.startsWith("$"));
  expect(new Set(dynamic)).toEqual(new Set(["$handle"]));
});
