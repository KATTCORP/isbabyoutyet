/**
 * Wall-clock ↔ UTC conversion for an IANA time zone, without Temporal or a
 * date library: `Intl.DateTimeFormat` knows every zone's offsets, and the
 * rest is arithmetic on `YYYY-MM-DD` / `HH:mm` strings.
 *
 * Instants are UTC milliseconds. A local date is `YYYY-MM-DD`, a local time
 * `HH:mm` (24-hour). Weekdays are ISO: 1 = Monday … 7 = Sunday.
 */

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export type LocalDateTime = {
  /** `YYYY-MM-DD` */
  date: string;
  /** `HH:mm`, 24-hour */
  time: string;
};

export type ZonedParts = LocalDateTime & {
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  weekday: number;
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone);
  if (cached) {
    return cached;
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    second: "2-digit",
    timeZone,
    year: "numeric",
  });
  formatters.set(timeZone, formatter);
  return formatter;
}

type NumericParts = {
  day: number;
  hour: number;
  minute: number;
  month: number;
  second: number;
  year: number;
};

function numericParts(instant: number, timeZone: string): NumericParts {
  const parts: NumericParts = { day: 0, hour: 0, minute: 0, month: 0, second: 0, year: 0 };
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (
      part.type === "day" ||
      part.type === "hour" ||
      part.type === "minute" ||
      part.type === "month" ||
      part.type === "second" ||
      part.type === "year"
    ) {
      parts[part.type] = Number(part.value);
    }
  }
  return parts;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Minutes east of UTC in `timeZone` at `instant` (Stockholm in summer: 120). */
export function zoneOffsetMinutes(instant: number, timeZone: string): number {
  const parts = numericParts(instant, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return Math.round((asUtc - Math.floor(instant / 1000) * 1000) / MINUTE_MS);
}

/** The wall-clock date, time and weekday at `instant` in `timeZone`. */
export function toZonedParts(instant: number, timeZone: string): ZonedParts {
  const parts = numericParts(instant, timeZone);
  const date = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  return { date, time: `${pad(parts.hour)}:${pad(parts.minute)}`, weekday: weekdayOf(date) };
}

/** The local `YYYY-MM-DD` at `instant` in `timeZone`. */
export function toLocalDate(instant: number, timeZone: string): string {
  return toZonedParts(instant, timeZone).date;
}

type DateParts = { day: number; month: number; year: number };

function parseDate(date: string): DateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    throw new Error(`Not a YYYY-MM-DD date: ${date}`);
  }
  return { day: Number(match[3]), month: Number(match[2]), year: Number(match[1]) };
}

type TimeParts = { hour: number; minute: number };

function parseTime(time: string): TimeParts {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) {
    throw new Error(`Not an HH:mm time: ${time}`);
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function isLocalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const parsed = parseDate(value);
  const roundTrip = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  return roundTrip.getUTCDate() === parsed.day && roundTrip.getUTCMonth() === parsed.month - 1;
}

export function isLocalTime(value: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

/** The wall-clock fields as if they were UTC: the starting guess for conversion. */
function wallClockAsUtc(local: LocalDateTime): number {
  const date = parseDate(local.date);
  const time = parseTime(local.time);
  return Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute);
}

/**
 * The UTC instant of a wall-clock date and time in `timeZone`.
 *
 * - A time skipped by spring-forward (02:30 on 28 March 2027 in Stockholm)
 *   moves forward by the gap, to 03:30 local.
 * - A time that happens twice in the autumn (02:30 on 31 October 2027) uses
 *   the first occurrence, still on summer time.
 */
export function zonedToUtc(opts: LocalDateTime & { timeZone: string }): number {
  const wall = wallClockAsUtc(opts);
  const offsetBefore = zoneOffsetMinutes(wall - DAY_MS, opts.timeZone);
  const offsetAfter = zoneOffsetMinutes(wall + DAY_MS, opts.timeZone);
  const matches = [offsetBefore, offsetAfter]
    .map((offset) => wall - offset * MINUTE_MS)
    .filter((instant) => {
      const parts = toZonedParts(instant, opts.timeZone);
      return parts.date === opts.date && parts.time === opts.time;
    });
  if (matches.length > 0) {
    return Math.min(...matches);
  }
  // In the gap: read the wall time with the offset from before the switch,
  // which lands the same distance past it.
  return wall - offsetBefore * MINUTE_MS;
}

/** `date` plus `days` calendar days (negative goes back). */
export function addDays(opts: { date: string; days: number }): string {
  const parsed = parseDate(opts.date);
  const next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + opts.days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/** ISO weekday of a local date: 1 = Monday … 7 = Sunday. */
export function weekdayOf(date: string): number {
  const parsed = parseDate(date);
  const day = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
  return day === 0 ? 7 : day;
}

/** The Monday on or before `date`. */
export function startOfWeek(date: string): string {
  return addDays({ date, days: 1 - weekdayOf(date) });
}

/** The first day of `date`'s month, moved by `months` (0 = the same month). */
export function startOfMonth(opts: { date: string; months: number }): string {
  const parsed = parseDate(opts.date);
  const first = new Date(Date.UTC(parsed.year, parsed.month - 1 + opts.months, 1));
  return `${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-01`;
}

/** The UTC instant local midnight starts `date` in `timeZone`. */
export function startOfLocalDay(opts: { date: string; timeZone: string }): number {
  return zonedToUtc({ date: opts.date, time: "00:00", timeZone: opts.timeZone });
}

export type WeeklyRule = {
  /** Length of each session. */
  durationMinutes: number;
  /** `HH:mm` on the studio's clock. */
  startLocal: string;
  timeZone: string;
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  weekday: number;
};

export type Occurrence = {
  endsAt: number;
  localDate: string;
  startsAt: number;
};

/**
 * Every occurrence of a weekly rule on local dates `from` … `through`
 * (inclusive), each converted to UTC on its own date, so a Tuesday 18:30
 * class stays at 18:30 local across daylight-saving switches.
 */
export function weeklyOccurrences(opts: {
  from: string;
  rule: WeeklyRule;
  through: string;
}): Array<Occurrence> {
  const occurrences: Array<Occurrence> = [];
  const offset = (opts.rule.weekday - weekdayOf(opts.from) + 7) % 7;
  for (
    let date = addDays({ date: opts.from, days: offset });
    date <= opts.through;
    date = addDays({ date, days: 7 })
  ) {
    const startsAt = zonedToUtc({
      date,
      time: opts.rule.startLocal,
      timeZone: opts.rule.timeZone,
    });
    occurrences.push({
      endsAt: startsAt + opts.rule.durationMinutes * MINUTE_MS,
      localDate: date,
      startsAt,
    });
  }
  return occurrences;
}
