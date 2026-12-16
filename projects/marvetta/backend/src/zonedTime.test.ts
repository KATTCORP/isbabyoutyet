import { describe, expect, test } from "vitest";
import {
  addDays,
  isLocalDate,
  isLocalTime,
  startOfLocalDay,
  startOfMonth,
  startOfWeek,
  toLocalDate,
  toZonedParts,
  weekdayOf,
  weeklyOccurrences,
  zoneOffsetMinutes,
  zonedToUtc,
} from "./zonedTime";

const STOCKHOLM = "Europe/Stockholm";

describe("zonedToUtc", () => {
  test("converts winter and summer wall times with their own offsets", () => {
    expect(
      new Date(
        zonedToUtc({ date: "2027-03-23", time: "18:30", timeZone: STOCKHOLM }),
      ).toISOString(),
    ).toBe("2027-03-23T17:30:00.000Z");
    expect(
      new Date(
        zonedToUtc({ date: "2027-03-30", time: "18:30", timeZone: STOCKHOLM }),
      ).toISOString(),
    ).toBe("2027-03-30T16:30:00.000Z");
  });

  test("a time skipped by spring-forward moves forward by the gap", () => {
    // 02:30 doesn't exist on 28 March 2027 in Stockholm; it becomes 03:30 CEST.
    const instant = zonedToUtc({ date: "2027-03-28", time: "02:30", timeZone: STOCKHOLM });
    expect(new Date(instant).toISOString()).toBe("2027-03-28T01:30:00.000Z");
    expect(toZonedParts(instant, STOCKHOLM).time).toBe("03:30");
  });

  test("a time that happens twice in the autumn uses the first occurrence", () => {
    const instant = zonedToUtc({ date: "2027-10-31", time: "02:30", timeZone: STOCKHOLM });
    expect(new Date(instant).toISOString()).toBe("2027-10-31T00:30:00.000Z");
  });

  test("works for zones far from Stockholm", () => {
    expect(
      new Date(
        zonedToUtc({ date: "2027-07-01", time: "09:00", timeZone: "America/New_York" }),
      ).toISOString(),
    ).toBe("2027-07-01T13:00:00.000Z");
    expect(zonedToUtc({ date: "2027-01-01", time: "00:00", timeZone: "UTC" })).toBe(
      Date.UTC(2027, 0, 1),
    );
  });

  test("rejects malformed dates and times", () => {
    expect(() => zonedToUtc({ date: "2027-3-1", time: "18:30", timeZone: STOCKHOLM })).toThrow(
      "Not a YYYY-MM-DD date",
    );
    expect(() => zonedToUtc({ date: "2027-03-01", time: "24:00", timeZone: STOCKHOLM })).toThrow(
      "Not an HH:mm time",
    );
  });
});

describe("wall-clock parts", () => {
  test("offsets and local parts follow the zone's rules", () => {
    expect(zoneOffsetMinutes(Date.UTC(2027, 0, 15), STOCKHOLM)).toBe(60);
    expect(zoneOffsetMinutes(Date.UTC(2027, 6, 15), STOCKHOLM)).toBe(120);
    expect(toZonedParts(Date.UTC(2027, 2, 27, 23, 30), STOCKHOLM)).toStrictEqual({
      date: "2027-03-28",
      time: "00:30",
      weekday: 7,
    });
    expect(toLocalDate(Date.UTC(2027, 11, 31, 23, 30), STOCKHOLM)).toBe("2028-01-01");
  });

  test("date arithmetic crosses months, years and leap days", () => {
    expect(addDays({ date: "2027-12-30", days: 3 })).toBe("2028-01-02");
    expect(addDays({ date: "2028-03-01", days: -1 })).toBe("2028-02-29");
    expect(weekdayOf("2027-03-28")).toBe(7);
    expect(weekdayOf("2027-03-29")).toBe(1);
    expect(startOfWeek("2027-03-28")).toBe("2027-03-22");
    expect(startOfMonth({ date: "2027-01-15", months: -1 })).toBe("2026-12-01");
    expect(startOfMonth({ date: "2027-12-15", months: 1 })).toBe("2028-01-01");
    expect(startOfLocalDay({ date: "2027-07-01", timeZone: STOCKHOLM })).toBe(
      Date.UTC(2027, 5, 30, 22),
    );
  });

  test("validates local dates and times", () => {
    expect(isLocalDate("2027-02-28")).toBe(true);
    expect(isLocalDate("2027-02-29")).toBe(false);
    expect(isLocalDate("27-02-01")).toBe(false);
    expect(isLocalTime("07:05")).toBe(true);
    expect(isLocalTime("7:05")).toBe(false);
    expect(isLocalTime("19:60")).toBe(false);
  });
});

describe("weeklyOccurrences", () => {
  test("a Tuesday 18:30 class stays at 18:30 local across the March switch", () => {
    const occurrences = weeklyOccurrences({
      from: "2027-03-15",
      rule: { durationMinutes: 60, startLocal: "18:30", timeZone: STOCKHOLM, weekday: 2 },
      through: "2027-04-06",
    });
    expect(occurrences.map((occurrence) => occurrence.localDate)).toStrictEqual([
      "2027-03-16",
      "2027-03-23",
      "2027-03-30",
      "2027-04-06",
    ]);
    expect(
      occurrences.map((occurrence) => new Date(occurrence.startsAt).toISOString()),
    ).toStrictEqual([
      "2027-03-16T17:30:00.000Z",
      "2027-03-23T17:30:00.000Z",
      "2027-03-30T16:30:00.000Z",
      "2027-04-06T16:30:00.000Z",
    ]);
    for (const occurrence of occurrences) {
      expect(toZonedParts(occurrence.startsAt, STOCKHOLM).time).toBe("18:30");
      expect(occurrence.endsAt - occurrence.startsAt).toBe(60 * 60_000);
    }
  });

  test("and back again across the October switch", () => {
    const occurrences = weeklyOccurrences({
      from: "2027-10-25",
      rule: { durationMinutes: 45, startLocal: "09:00", timeZone: STOCKHOLM, weekday: 7 },
      through: "2027-11-07",
    });
    expect(
      occurrences.map((occurrence) => new Date(occurrence.startsAt).toISOString()),
    ).toStrictEqual(["2027-10-31T08:00:00.000Z", "2027-11-07T08:00:00.000Z"]);
    const before = weeklyOccurrences({
      from: "2027-10-18",
      rule: { durationMinutes: 45, startLocal: "09:00", timeZone: STOCKHOLM, weekday: 7 },
      through: "2027-10-24",
    });
    expect(new Date(before[0]!.startsAt).toISOString()).toBe("2027-10-24T07:00:00.000Z");
  });

  test("is empty when the range has no such weekday", () => {
    expect(
      weeklyOccurrences({
        from: "2027-03-16",
        rule: { durationMinutes: 60, startLocal: "10:00", timeZone: STOCKHOLM, weekday: 1 },
        through: "2027-03-21",
      }),
    ).toStrictEqual([]);
  });
});
