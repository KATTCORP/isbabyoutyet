import { expect, test } from "vitest";
import { calendarFeedEarliestDate } from "./calendarFeed";

test("the feed reaches six calendar months back, kept inside a shorter month", () => {
  expect(calendarFeedEarliestDate("2027-09-23")).toBe("2027-03-23");
  expect(calendarFeedEarliestDate("2027-03-01")).toBe("2026-09-01");
  expect(calendarFeedEarliestDate("2027-08-31")).toBe("2027-02-28");
  expect(calendarFeedEarliestDate("2028-08-31")).toBe("2028-02-29");
  expect(calendarFeedEarliestDate("2027-12-31")).toBe("2027-06-30");
});
