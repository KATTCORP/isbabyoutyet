import { useEffect, useState } from "react";
import type { ReactNode } from "react";

/** What `renderModal` gets: whether to show, and how to answer. */
export type Question = { readonly answer: (yes: boolean) => void; readonly open: boolean };

/**
 * A yes/no question to `await` before acting: `children` gets `ask()`, which
 * shows `renderModal` and resolves with what it passes to `answer`, or `false`
 * if the question ends without one (a newer one replaces it, or this
 * unmounts), and at once when asked while unmounted.
 */
export function Ask(props: {
  children: (ask: () => Promise<boolean>) => ReactNode;
  renderModal: (question: Question) => ReactNode;
}) {
  // The open question, kept outside rendering so a newer `ask()` or unmounting
  // ends it at once, even before any render commits. Resolving twice does nothing.
  const [slot] = useState(() => {
    let current: PromiseWithResolvers<boolean> | null = null;
    let mounted = false;
    return {
      /** Whether `question` is the open one. */
      holds: (question: PromiseWithResolvers<boolean>) => current === question,
      /** Whether the effects are connected: false before mount, after unmount, and while hidden. */
      isMounted: () => mounted,
      /** Ends the open question `false`, and opens `next` (if any) in its place. */
      replace: (next: PromiseWithResolvers<boolean> | null) => {
        current?.resolve(false);
        current = next;
      },
      setMounted: (value: boolean) => {
        mounted = value;
      },
    };
  });
  // Cleanup also runs while staying mounted (an `<Activity>` hiding, Fast
  // Refresh, StrictMode's reconnect), and setup runs again after it.
  useEffect(() => {
    slot.setMounted(true);
    return () => {
      slot.setMounted(false);
      slot.replace(null);
    };
  }, [slot]);
  // The same question, to render the modal from.
  const [shown, setShown] = useState<PromiseWithResolvers<boolean> | null>(null);

  async function ask() {
    // Nothing would ever answer it.
    if (!slot.isMounted()) {
      return false;
    }
    const question = Promise.withResolvers<boolean>();
    slot.replace(question);
    setShown(question);
    // Never rejects, so this always runs. The effect cleanup may have ended
    // the question without unmounting, so hide it whether or not it's open.
    const yes = await question.promise;
    if (slot.holds(question)) {
      slot.replace(null);
    }
    setShown((current) => (current === question ? null : current));
    return yes;
  }

  return (
    <>
      {props.children(ask)}
      {props.renderModal({
        answer: (yes) => shown?.resolve(yes),
        open: shown !== null,
      } satisfies Question)}
    </>
  );
}
