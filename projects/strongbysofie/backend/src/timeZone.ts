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
