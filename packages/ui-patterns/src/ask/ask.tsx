import { useEffect, useState } from "react";
import type { ReactNode } from "react";

/** What `renderModal` gets: whether to show, and how to answer. */
export type Question<T> = { readonly answer: (value: T) => void; readonly open: boolean };

/**
 * Something to `await` before acting: `children` gets `ask()`, which shows
 * `renderModal` and resolves with what it passes to `answer`, or `undefined` if
 * the question ends without one (a newer one replaces it, or this unmounts).
 */
export function Ask<T>(props: {
  children: (ask: () => Promise<T | undefined>) => ReactNode;
  renderModal: (question: Question<T>) => ReactNode;
}) {
  const [pending, setPending] = useState<PromiseWithResolvers<T | undefined> | null>(null);
  // Runs when a question is replaced or this unmounts; once answered, resolving again does nothing.
  useEffect(() => {
    if (pending) {
      return () => pending.resolve(undefined);
    }
  }, [pending]);

  async function ask() {
    const answer = Promise.withResolvers<T | undefined>();
    setPending(answer);
    // Never rejects, so this always runs.
    const value = await answer.promise;
    setPending((shown) => (shown === answer ? null : shown));
    return value;
  }

  return (
    <>
      {props.children(ask)}
      {props.renderModal({
        answer: (value) => pending?.resolve(value),
        open: pending !== null,
      } satisfies Question<T>)}
    </>
  );
}
