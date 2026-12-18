import { useEffect, useState } from "react";

/**
 * `value`, but each one shown for at least `minMs` before the next replaces
 * it, so a fast run of changes (a confirmation that goes from sending to
 * delivered in a moment) doesn't flicker past unreadably. The external
 * system is one timer: a newer value waits out the rest of the shown one's
 * time; the newest replaces any still waiting.
 */
export function useHeldValue<T>(value: T, minMs: number): T {
  const [shown, setShown] = useState(() => ({ at: Date.now(), value }));
  useEffect(() => {
    if (Object.is(shown.value, value)) {
      return undefined;
    }
    const wait = Math.max(0, shown.at + minMs - Date.now());
    const timer = setTimeout(() => setShown({ at: Date.now(), value }), wait);
    return () => clearTimeout(timer);
  }, [minMs, shown, value]);
  return shown.value;
}
