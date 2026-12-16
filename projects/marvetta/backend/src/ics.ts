/**
 * A pure iCalendar (RFC 5545) generator for booked sessions: one VEVENT per
 * session, so a course booking is one file with every session in it.
 *
 * - `UID` is `{sessionId}@marvetta.com`, stable for the session's lifetime,
 *   so a later file with a higher `SEQUENCE` updates or cancels the event a
 *   calendar app already has.
 * - `DTSTART` / `DTEND` are UTC (`…Z`); calendar apps show them in the
 *   viewer's zone.
 * - Lines are CRLF-terminated and folded at 75 octets.
 */

export const ICS_UID_DOMAIN = "marvetta.com";

export type IcsEvent = {
  description: string;
  endsAt: number;
  location: string;
  /** `sessions.icsSequence`: bumped on every change people must see. */
  sequence: number;
  /** Convex session id; becomes the UID. */
  sessionId: string;
  startsAt: number;
  status: "cancelled" | "confirmed";
  summary: string;
  /** A link back to the booking or the session page. */
  url: string | null;
};

export type IcsCalendar = {
  events: ReadonlyArray<IcsEvent>;
  /** Shown by some apps when the file is imported as a calendar. */
  name: string;
  /** `DTSTAMP`: when the file was made, in UTC ms. */
  now: number;
};

export function icsUid(sessionId: string): string {
  return `${sessionId}@${ICS_UID_DOMAIN}`;
}

/** `20270328T163000Z` */
export function formatIcsUtc(instant: number): string {
  return new Date(instant)
    .toISOString()
    .replaceAll(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/** Escapes a TEXT value: backslash, semicolon, comma and newlines. */
export function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", String.raw`\\`)
    .replaceAll(";", String.raw`\;`)
    .replaceAll(",", String.raw`\,`)
    .replaceAll(/\r?\n/g, String.raw`\n`);
}

const encoder = new TextEncoder();

/**
 * Folds a content line at 75 octets (RFC 5545 §3.1), never splitting a
 * UTF-8 character; continuation lines start with a space.
 */
export function foldIcsLine(line: string): string {
  const chunks: Array<string> = [];
  let current = "";
  let currentOctets = 0;
  let limit = 75;
  for (const char of line) {
    const octets = encoder.encode(char).length;
    if (currentOctets + octets > limit) {
      chunks.push(current);
      current = "";
      currentOctets = 0;
      // Continuation lines spend one octet on the leading space.
      limit = 74;
    }
    current += char;
    currentOctets += octets;
  }
  chunks.push(current);
  return chunks.join("\r\n ");
}

function eventLines(opts: { event: IcsEvent; now: number }): Array<string> {
  const event = opts.event;
  const lines = [
    "BEGIN:VEVENT",
    `UID:${icsUid(event.sessionId)}`,
    `SEQUENCE:${event.sequence}`,
    `DTSTAMP:${formatIcsUtc(opts.now)}`,
    `DTSTART:${formatIcsUtc(event.startsAt)}`,
    `DTEND:${formatIcsUtc(event.endsAt)}`,
    `SUMMARY:${escapeIcsText(event.summary)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    `STATUS:${event.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
  ];
  if (event.url !== null) {
    lines.push(`URL:${event.url}`);
  }
  lines.push("END:VEVENT");
  return lines;
}

/** The whole `.ics` file, CRLF line endings included. */
export function buildIcs(calendar: IcsCalendar): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Marvetta//Bookings//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendar.name)}`,
    ...calendar.events.flatMap((event) => eventLines({ event, now: calendar.now })),
    "END:VCALENDAR",
  ];
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}
