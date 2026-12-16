import { expect, test } from "vitest";

import { scheduleSearchSchema, weekSearch } from "@/lib/schedule-search";

test("the schedule's search falls back instead of failing on bad values", () => {
  expect(scheduleSearchSchema.parse({})).toEqual({ view: "week", week: undefined });
  expect(scheduleSearchSchema.parse({ view: "past", week: "2026-12-14" })).toEqual({
    view: "past",
    week: "2026-12-14",
  });
  expect(scheduleSearchSchema.parse({ view: "month", week: "next" })).toEqual({
    view: "week",
    week: undefined,
  });
});

test("a date's week search starts on its Monday", () => {
  expect(weekSearch("2026-12-17")).toEqual({ view: "week", week: "2026-12-14" });
});
