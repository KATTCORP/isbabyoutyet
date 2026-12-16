/**
 * Numbers, money, dates and times for the coach's screens, in the UI's
 * language. Instants are UTC milliseconds shown on the session's (or
 * studio's) clock; local dates are `YYYY-MM-DD` strings that need no zone.
 */
import type { LocalizedText } from "@marvetta/backend/convex/validators";

import { getLocale } from "@/paraglide/runtime";

/** Integer öre / pence as currency: whole amounts without decimals ("200 kr", "£18"). */
export function formatMoney(opts: { currency: string; ore: number }): string {
  const whole = opts.ore % 100 === 0;
  return new Intl.NumberFormat(getLocale(), {
    currency: opts.currency,
    maximumFractionDigits: whole ? 0 : 2,
    minimumFractionDigits: whole ? 0 : 2,
    style: "currency",
  }).format(opts.ore / 100);
}

/** A share in 0–1 as a whole percentage ("82 %"). */
export function formatPercent(share: number): string {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0, style: "percent" }).format(
    share,
  );
}

/** A count with the locale's grouping ("1 240"). */
export function formatCount(count: number): string {
  return new Intl.NumberFormat(getLocale()).format(count);
}

/** Wall-clock time on `timeZone` ("18:30"). */
export function formatTime(opts: { at: number; timeZone: string }): string {
  return new Intl.DateTimeFormat(getLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: opts.timeZone,
  }).format(opts.at);
}

/** A local date (`YYYY-MM-DD`) as noon UTC, so formatting it in UTC never shifts the day. */
function localDateInstant(localDate: string): number {
  return Date.parse(`${localDate}T12:00:00Z`);
}

type DateStyle = "long" | "medium" | "short" | "weekday";

const dateStyles = {
  long: { day: "numeric", month: "long", weekday: "long" },
  medium: { day: "numeric", month: "short", weekday: "short" },
  short: { day: "numeric", month: "short" },
  weekday: { weekday: "short" },
} as const satisfies Record<DateStyle, Intl.DateTimeFormatOptions>;

/** A local date ("Tuesday 15 December", "Tue 15 Dec", "15 Dec", "Tue"). */
export function formatLocalDate(opts: { date: string; style: DateStyle }): string {
  return new Intl.DateTimeFormat(getLocale(), {
    ...dateStyles[opts.style],
    timeZone: "UTC",
  }).format(localDateInstant(opts.date));
}

/** An instant's date on `timeZone`, with the year when it isn't this year's. */
export function formatDay(opts: { at: number; now: number; timeZone: string }): string {
  const sameYear = new Date(opts.at).getUTCFullYear() === new Date(opts.now).getUTCFullYear();
  return new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    timeZone: opts.timeZone,
    year: sameYear ? undefined : "numeric",
  }).format(opts.at);
}

/** The day number of a local date ("15"). */
export function localDayNumber(localDate: string): string {
  return String(Number(localDate.slice(8, 10)));
}

/** "in 3 hours", "2 days ago", from the largest unit that fits. */
export function formatRelative(opts: { at: number; now: number }): string {
  const format = new Intl.RelativeTimeFormat(getLocale(), { numeric: "auto" });
  const minutes = Math.round((opts.at - opts.now) / 60_000);
  if (Math.abs(minutes) < 60) {
    return format.format(minutes, "minute");
  }
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) {
    return format.format(hours, "hour");
  }
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) {
    return format.format(days, "day");
  }
  return format.format(Math.round(days / 30), "month");
}

/**
 * Coach-written text in the UI's language. A side not written yet (`""`)
 * falls back to the other language.
 */
export function localized(text: LocalizedText): string {
  return getLocale() === "sv" ? text.sv || text.en : text.en || text.sv;
}

/** Up to two initials for an avatar ("Kraft Muay Thai" → "KM"). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}
