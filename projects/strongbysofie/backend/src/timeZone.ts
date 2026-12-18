/** Sofie and her participants are in Malmö; a profile without a valid browser zone uses this. */
export const DEFAULT_TIME_ZONE = "Europe/Stockholm";
export const TIME_ZONE_HINT_HEADER = "x-time-zone";

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone }).resolvedOptions();
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(timeZone: string | null | undefined): string {
  return timeZone && isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
}

/** The calendar day (`YYYY-MM-DD`) it is in Stockholm at `instant` (ms). */
export function stockholmDate(instant: number) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    timeZone: DEFAULT_TIME_ZONE,
    year: "numeric",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The local time it is in Stockholm at `instant` (ms), as `YYYY-MM-DDTHH:MM`: comparable with a class's start. */
export function stockholmDateTime(instant: number) {
  // Swedish writes the time as `HH:MM`, on a 24-hour clock.
  const time = new Intl.DateTimeFormat("sv-SE", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone: DEFAULT_TIME_ZONE,
  }).format(instant);
  return `${stockholmDate(instant)}T${time}`;
}
