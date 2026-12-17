/**
 * A ref callback for a `<video>` shown over a placeholder: it sets
 * `data-ready` on the video once it has a frame to show, so CSS can fade it in.
 * The external system is the media element's loading (its `loadeddata` and
 * `error` events) and one timer.
 *
 * The video may have loaded before this runs (it autoplays from the server's
 * HTML, before hydration), so a frame already there counts at once. A clip
 * that fails, or a browser that won't load it (low-power mode), still shows
 * its poster: an error, or {@link REVEAL_FALLBACK_MS} without a frame, reveals
 * it anyway.
 */

/**
 * How long the placeholder may stand in before the video (and with it the poster) is shown regardless.
 * @internal Exported for tests.
 */
export const REVEAL_FALLBACK_MS = 2500;

/** `HTMLMediaElement.HAVE_CURRENT_DATA`: the current frame is there to draw. */
const HAVE_CURRENT_DATA = 2;

export function revealWhenReady(video: HTMLVideoElement | null): (() => void) | undefined {
  if (video === null) {
    return undefined;
  }
  const reveal = () => {
    video.dataset.ready = "";
  };
  if (video.readyState >= HAVE_CURRENT_DATA) {
    reveal();
    return undefined;
  }
  const timer = setTimeout(reveal, REVEAL_FALLBACK_MS);
  const done = () => {
    clearTimeout(timer);
    reveal();
  };
  video.addEventListener("loadeddata", done, { once: true });
  // A `<source>` that fails fires `error` on itself, not the video: catch it on the way down.
  video.addEventListener("error", done, { capture: true, once: true });
  return () => {
    clearTimeout(timer);
    video.removeEventListener("loadeddata", done);
    video.removeEventListener("error", done, { capture: true });
  };
}
