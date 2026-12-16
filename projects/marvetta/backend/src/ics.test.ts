import { describe, expect, test } from "vitest";
import { buildIcs, escapeIcsText, foldIcsLine, formatIcsUtc, icsUid } from "./ics";
import type { IcsEvent } from "./ics";

const event: IcsEvent = {
  description: "Bring gloves; water, and a towel.\nSee you!",
  endsAt: Date.UTC(2027, 2, 30, 17, 30),
  location: "Kraft gym, Hornsgatan 98, Stockholm",
  sequence: 2,
  sessionId: "k57abc123",
  startsAt: Date.UTC(2027, 2, 30, 16, 30),
  status: "confirmed",
  summary: "Muay Thai nybörjare",
  url: "https://marvetta.com/kraftmuaythai/booking/token",
};

describe("buildIcs", () => {
  test("one VEVENT per session, UTC times, stable UID and SEQUENCE", () => {
    const ics = buildIcs({
      events: [event],
      name: "Kraft Muay Thai",
      now: Date.UTC(2027, 2, 1, 8),
    });
    const lines = ics.split("\r\n");
    expect(lines).toEqual(
      expect.arrayContaining([
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Kraft Muay Thai",
        "BEGIN:VEVENT",
        "UID:k57abc123@marvetta.com",
        "SEQUENCE:2",
        "DTSTAMP:20270301T080000Z",
        "DTSTART:20270330T163000Z",
        "DTEND:20270330T173000Z",
        "SUMMARY:Muay Thai nybörjare",
        String.raw`DESCRIPTION:Bring gloves\; water\, and a towel.\nSee you!`,
        String.raw`LOCATION:Kraft gym\, Hornsgatan 98\, Stockholm`,
        "STATUS:CONFIRMED",
        "URL:https://marvetta.com/kraftmuaythai/booking/token",
        "END:VEVENT",
        "END:VCALENDAR",
      ]),
    );
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
  });

  test("a course is one file with every session; cancelled ones say so", () => {
    const ics = buildIcs({
      events: [event, { ...event, sessionId: "k57def456", status: "cancelled", url: null }],
      name: "Mammaträning",
      now: 0,
    });
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:k57def456@marvetta.com");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics.match(/^URL:/gm)).toHaveLength(1);
  });
});

describe("helpers", () => {
  test("uid and UTC format", () => {
    expect(icsUid("abc")).toBe("abc@marvetta.com");
    expect(formatIcsUtc(Date.UTC(2027, 9, 31, 0, 30, 15, 250))).toBe("20271031T003015Z");
  });

  test("escapes backslashes too", () => {
    expect(escapeIcsText(String.raw`a\b`)).toBe(String.raw`a\\b`);
  });

  test("folds long lines at 75 octets without splitting a character", () => {
    const line = `SUMMARY:${"å".repeat(60)}`;
    const folded = foldIcsLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    const encoder = new TextEncoder();
    for (const part of parts) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(parts.slice(1).every((part) => part.startsWith(" "))).toBe(true);
    expect(parts.map((part, index) => (index === 0 ? part : part.slice(1))).join("")).toBe(line);
    expect(foldIcsLine("SHORT:1")).toBe("SHORT:1");
  });
});
