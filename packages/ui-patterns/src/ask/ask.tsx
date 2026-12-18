import { useEffect, useState } from "react";
import type { ReactNode } from "react";

/** What `renderModal` gets: whether to show, and how to answer. */
export type Question<T> = { readonly answer: (value: T) => void; readonly open: boolean };

/**
 * Something to `await` before acting: `children` gets `ask()`, which shows
 * `renderModal` and resolves with what it passes to `answer`, or `undefined` if
 * the question ends without one (a newer one replaces it, or this unmounts),
 * and at once when asked while unmounted.
 */
export function Ask<T>(props: {
  children: (ask: () => Promise<T | undefined>) => ReactNode;
  renderModal: (question: Question<T>) => ReactNode;
}) {
  // The open question, kept outside rendering so a newer `ask()` or unmounting
  // ends it at once, even before any render commits. Resolving twice does nothing.
  const [slot] = useState(() => {
    let current: PromiseWithResolvers<T | undefined> | null = null;
    let mounted = false;
    return {
      /** Whether `question` is the open one. */
      holds: (question: PromiseWithResolvers<T | undefined>) => current === question,
      /** Whether the effects are connected: false before mount, after unmount, and while hidden. */
      isMounted: () => mounted,
      /** Ends the open question `undefined`, and opens `next` (if any) in its place. */
      replace: (next: PromiseWithResolvers<T | undefined> | null) => {
        current?.resolve(undefined);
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
  const [shown, setShown] = useState<PromiseWithResolvers<T | undefined> | null>(null);

  async function ask() {
    // Nothing would ever answer it.
    if (!slot.isMounted()) {
      return undefined;
    }
    const question = Promise.withResolvers<T | undefined>();
    slot.replace(question);
    setShown(question);
    // Never rejects, so this always runs. The effect cleanup may have ended
    // the question without unmounting, so hide it whether or not it's open.
    const value = await question.promise;
    if (slot.holds(question)) {
      slot.replace(null);
    }
    setShown((current) => (current === question ? null : current));
    return value;
  }

  return (
    <>
      {props.children(ask)}
      {props.renderModal({
        answer: (value) => shown?.resolve(value),
        open: shown !== null,
      } satisfies Question<T>)}
    </>
  );
}
