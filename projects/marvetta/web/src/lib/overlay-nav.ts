/**
 * Route-backed overlays (session panel, offering editor, client panel, the
 * dialogs inside them): open with a pushed history entry, close by going
 * back. Copied from Is Baby Out Yet?'s `overlay-nav.ts` and made generic: a
 * route component calls `useRouteOverlay({ close })` with where closing
 * lands.
 *
 * The overlay owns its open state (deferred one frame so Base UI plays its
 * enter transition), the form guard, and the close navigation that runs
 * once the exit transition ends. Spread `rootProps` onto the Base UI Root
 * and wrap forms in `FormGuardProvider guard={overlay.guard}`.
 *
 * Closing navigates with `ignoreBlocker`: the guard already vetted the
 * dismissal (or the caller closed after a save), and a blocked navigation
 * would strand the URL on an overlay route with nothing visible.
 *
 * External system: Base UI's transition lifecycle (one animation frame) and
 * the router's history. This file may use `useState` / `useEffect`.
 */
import { useRouter } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useFormGuard } from "@workspace/ui-patterns/form-guard";
import type { FormGuardHandle } from "@workspace/ui-patterns/form-guard";

/** History state marking an entry an overlay was pushed onto. */
type OverlayHistoryState = { overlay: true | undefined };

type OverlayOpenInput = Omit<
  LinkProps,
  "resetScroll" | "state" | "replace" | "preload" | "ignoreBlocker"
>;
type OverlayCloseInput = Omit<LinkProps, "resetScroll" | "replace" | "ignoreBlocker">;

/**
 * Link options to *open* an overlay: push a history entry, keep scroll,
 * and mark `state.overlay` so closing can prefer `history.back()`.
 */
export function openOverlayLink(options: OverlayOpenInput): LinkProps {
  return {
    ...options,
    resetScroll: false,
    state: { overlay: true },
  };
}

/**
 * Link options to *close* an overlay by replacing (when there is no entry to go back to).
 *
 * @internal exported for tests
 */
export function closeOverlayLink(options: OverlayCloseInput): LinkProps {
  return {
    ...options,
    replace: true,
    resetScroll: false,
  };
}

type OverlayHistory = {
  back: (options: { ignoreBlocker: boolean }) => void;
  canGoBack: () => boolean;
  location: { state: OverlayHistoryState };
};

/**
 * Close an overlay: `history.back()` when it was push-opened (so Back and
 * the dialog's close agree), otherwise navigate to `closeLink`.
 *
 * @internal exported for tests
 */
export function dismissOverlay(opts: {
  closeLink: LinkProps;
  history: OverlayHistory;
  navigate: (closeLink: LinkProps) => void;
}) {
  if (opts.history.location.state.overlay === true && opts.history.canGoBack()) {
    opts.history.back({ ignoreBlocker: true });
    return;
  }
  opts.navigate({ ...opts.closeLink, ignoreBlocker: true });
}

/** Props for the Base UI Root of a route-backed overlay. */
type OverlayRootProps = FormGuardHandle["rootProps"] & {
  onOpenChangeComplete: (open: boolean) => void;
};

/** What a presentational overlay needs from its route. */
export type OverlayControl = {
  /** Close unconditionally (after a save, Cancel); navigation follows the exit transition. */
  close: () => void;
  /** Wrap the overlay's forms: `<FormGuardProvider guard={overlay.guard}>`. */
  guard: FormGuardHandle;
  /** Spread onto the Base UI Root. */
  rootProps: OverlayRootProps;
};

/**
 * The open state, guard and close navigation of the overlay the calling
 * route renders. `close` is where closing lands when the overlay was not
 * opened by a push (a cold load or a shared link).
 */
export function useRouteOverlay(spec: { close: OverlayCloseInput }): OverlayControl {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // Open after the first paint so Base UI sees closed → open and plays
    // its enter transition. Must stay async (one frame), not a layout effect.
    const frame = requestAnimationFrame(() => {
      setOpen(true);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  const guard = useFormGuard({ onOpenChange: setOpen, open });
  const closeLink = closeOverlayLink(spec.close);
  return {
    close: guard.close,
    guard,
    rootProps: {
      ...guard.rootProps,
      onOpenChangeComplete: (nextOpen) => {
        if (nextOpen) {
          return;
        }
        dismissOverlay({
          closeLink,
          history: router.history,
          navigate: (link) => {
            void router.navigate(link);
          },
        });
      },
    },
  };
}
