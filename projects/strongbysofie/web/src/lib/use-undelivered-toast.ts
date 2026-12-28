import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { toast } from "sonner";

import { m } from "@/paraglide/messages";

/**
 * A toast when the confirmation turns out not to have arrived while the
 * booking's page is open: the person may be far down, paying. It stays
 * until closed or the trouble is over, and its button goes to the email
 * field in `box`. None when the page loads with the trouble already there
 * (the box at the top says it). The external system is sonner.
 *
 * `undeliveredTo` is the address it didn't reach, `null` when nothing is
 * wrong; another address that fails too gets a toast of its own.
 */
export function useUndeliveredToast(
  undeliveredTo: string | null,
  box: RefObject<HTMLElement | null>,
) {
  const last = useRef(undeliveredTo);
  useEffect(() => {
    const isNews = undeliveredTo !== last.current;
    last.current = undeliveredTo;
    if (undeliveredTo === null || !isNews) {
      return undefined;
    }
    const field = box.current?.querySelector("input");
    const id = toast.error(m.booking_confirmation_failed_toast({ email: undeliveredTo }), {
      action: field
        ? {
            label: m.booking_confirmation_failed_action(),
            onClick: (event) => {
              // Leave the toast first: sonner gives the focus back to where it was before.
              event.currentTarget.blur();
              field.scrollIntoView({ block: "center" });
              field.focus({ preventScroll: true });
            },
          }
        : undefined,
      duration: Number.POSITIVE_INFINITY,
      // The light pages' `--destructive`, filled: the site's other toasts are all black.
      style: { background: "#a12a1c", borderColor: "#a12a1c", color: "#ffffff" },
    });
    return () => {
      toast.dismiss(id);
    };
  }, [box, undeliveredTo]);
}
