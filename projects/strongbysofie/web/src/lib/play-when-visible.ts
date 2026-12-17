/**
 * A ref callback for a muted, looping `<video>`: it plays while at least a
 * quarter of it is on screen and pauses when it leaves, so a clip scrolled
 * past doesn't keep decoding. The external system is an IntersectionObserver.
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
      // Rejects when nothing is playable (reduced motion leaves no source).
      video.play().catch(() => undefined);
    },
    { threshold: 0.25 },
  );
  observer.observe(video);
  return () => {
    observer.disconnect();
  };
}
