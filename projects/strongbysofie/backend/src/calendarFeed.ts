/**
 * How far back the admin calendar (`convex/calendarFeed.ts`, served by the
 * web app at `/calendar/admin/<token>.ics`) reaches: classes before this
 * date are left out, and so are courses whose last class is.
 */
const MONTHS_BACK = 6;

/**
 * The first `YYYY-MM-DD` the feed shows, given today in Malmö: the same day
 * six calendar months earlier, or that month's last day when it has no such
 * day (31 August → 28 or 29 February).
 */
export function calendarFeedEarliestDate(today: string) {
  const [year = 0, month = 1, day = 1] = today.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 - MONTHS_BACK, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}
