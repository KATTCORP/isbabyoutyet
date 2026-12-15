/** Set on a clip while its visitor has paused it, so scrolling back doesn't restart it. */
export const PAUSED_BY_VISITOR = "pausedByVisitor";

/**
 * A ref callback for a muted, looping `<video preload="none">`: it plays while
 * at least a quarter of it is on screen and pauses when it leaves. Nothing is
 * downloaded until it first comes into view, so a clip far down the page costs
 * nothing until someone scrolls to it. A clip the visitor paused stays paused.
 */
export function playWhenVisible(video: HTMLVideoElement | null): (() => void) | undefined {
  if (video === null) {
    return undefined;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      if (!visible) {
        video.pause();
        return;
      }
      if (video.dataset[PAUSED_BY_VISITOR] === undefined) {
        // Rejects when nothing is playable (reduced motion leaves no source).
        video.play().catch(() => undefined);
      }
    },
    { threshold: 0.25 },
  );
  observer.observe(video);
  return () => {
    observer.disconnect();
  };
}
