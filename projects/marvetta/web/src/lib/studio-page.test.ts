import { isNotFound } from "@tanstack/react-router";
import { expect, test } from "vitest";

import { found, movedHref, studioPageOr404 } from "@/lib/studio-page";
import { publicWorld, studioPageFixture } from "@/test/publicFixtures";

/** Whether `run` throws the router's 404. */
function throwsNotFound(run: () => void): boolean {
  try {
    run();
  } catch (error) {
    return isNotFound(error);
  }
  return false;
}

test("something that went while the page was open becomes the router's 404", () => {
  expect(found(0)).toBe(0);
  expect(
    throwsNotFound(() => {
      found(null);
    }),
  ).toBe(true);

  const page = studioPageFixture(publicWorld());
  expect(studioPageOr404(page)).toBe(page);
  expect(
    throwsNotFound(() => {
      studioPageOr404({ handle: "new", kind: "redirect" });
    }),
  ).toBe(true);
  expect(
    throwsNotFound(() => {
      studioPageOr404(null);
    }),
  ).toBe(true);
});

test("a moved studio keeps the rest of the address", () => {
  expect(movedHref({ pathname: "/old", search: "", slug: "new" })).toBe("/new");
  expect(movedHref({ pathname: "/old/schedule", search: "?week=1", slug: "new" })).toBe(
    "/new/schedule?week=1",
  );
});
