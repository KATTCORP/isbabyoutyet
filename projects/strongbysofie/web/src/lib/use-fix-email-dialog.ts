import { useRouter, useRouterState } from "@tanstack/react-router";
import { useFormGuard } from "@workspace/ui-patterns/form";
import type { FormGuardHandle } from "@workspace/ui-patterns/form";
import { useRef, useState } from "react";

/** The dialog as it was opened: which address it is about, and whether it is still up. */
type Opened = { readonly email: string; readonly open: boolean };

/** What the dialog and the button that opens it need. */
export type FixEmailDialogControl = {
  /** Closes it; resolves once it is gone, for the form to stay pending until then. */
  readonly close: () => Promise<void>;
  /** Wraps its form (`FormGuardScope`). */
  readonly guard: FormGuardHandle;
  readonly open: () => void;
  /** The address it was opened for, until it is fully closed; `null` then. */
  readonly openedFor: string | null;
  /** Spread onto the Base UI Root. */
  readonly rootProps: FormGuardHandle["rootProps"] & {
    readonly onOpenChangeComplete: (open: boolean) => void;
  };
};

/**
 * The open state of the dialog that fixes a booking's address. The live
 * booking changes under it the moment the new address is saved, so it keeps
 * what it was opened with until its exit animation has ended, and closes by
 * itself (animated too) once `failedEmail` is no longer the address it was
 * opened for: saved, paid, cancelled.
 *
 * As Is Baby Out Yet?'s overlays do (`overlay-nav.ts`), it opens with a
 * pushed history entry marked `overlay`, so "back" closes it, and closing it
 * otherwise goes back once it is gone. No address of its own: a reload has
 * the page without it. The external systems are the router's history and
 * Base UI's open/close lifecycle.
 */
export function useFixEmailDialog(
  /** The address to fix now; `null` when there is nothing to fix. */
  failedEmail: string | null,
): FixEmailDialogControl {
  const router = useRouter();
  const onOverlayEntry = useRouterState({
    select: (state) => state.location.state.overlay === true,
  });
  const [opened, setOpened] = useState<Opened | null>(null);
  const onClosed = useRef<(() => void) | null>(null);
  const guard = useFormGuard({
    onOpenChange: (open) => {
      setOpened((now) => (now ? { ...now, open } : now));
    },
    open: opened !== null && opened.open && opened.email === failedEmail && onOverlayEntry,
  });
  return {
    close: async () => {
      await new Promise<void>((resolve) => {
        onClosed.current = resolve;
        guard.close();
      });
    },
    guard,
    open: () => {
      if (failedEmail === null) {
        return;
      }
      setOpened({ email: failedEmail, open: true });
      void router.navigate({
        hash: true,
        resetScroll: false,
        search: true,
        state: { overlay: true },
        to: ".",
      });
    },
    openedFor: opened?.email ?? null,
    rootProps: {
      ...guard.rootProps,
      onOpenChangeComplete: (open) => {
        if (open) {
          return;
        }
        setOpened(null);
        onClosed.current?.();
        onClosed.current = null;
        // Closed by "back", its entry is already gone. The guard has answered for unsaved edits.
        if (router.history.location.state.overlay === true) {
          router.history.back({ ignoreBlocker: true });
        }
      },
    },
  };
}
