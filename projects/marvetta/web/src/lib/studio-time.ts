/**
 * Time-zone helpers for studio pages: sessions show on the studio's clock,
 * plus the visitor's own when that reads differently.
 */
import { zoneOffsetMinutes } from "@marvetta/backend/src/zonedTime";

/** The city an IANA zone is named after ("Europe/Stockholm" → "Stockholm"). */
export function zoneCity(timeZone: string): string {
  const city = timeZone.split("/").at(-1) ?? timeZone;
  return city.replaceAll("_", " ");
}

/**
 * The visitor's zone when its clock reads differently from `timeZone` at
 * `at`, else null (no zone known yet, or the same time either way).
 */
export function otherClock(opts: {
  at: number;
  timeZone: string;
  viewerTimeZone: string | null;
}): string | null {
  if (opts.viewerTimeZone === null || opts.viewerTimeZone === opts.timeZone) {
    return null;
  }
  const same =
    zoneOffsetMinutes(opts.at, opts.viewerTimeZone) === zoneOffsetMinutes(opts.at, opts.timeZone);
  return same ? null : opts.viewerTimeZone;
}
