// @vitest-environment jsdom
import { expect, test, vi } from "vitest";

import { REVEAL_FALLBACK_MS, revealWhenReady } from "@/lib/reveal-when-ready";

type Watched = Disposable & {
  readonly stop: () => void;
  readonly video: HTMLVideoElement;
};

/** A video with the given `readyState` (jsdom loads nothing, so it is stood in for), watched by the seam. */
function watchVideo(readyState: number): Watched {
  vi.useFakeTimers();
  const video = document.createElement("video");
  Object.defineProperty(video, "readyState", { value: readyState });
  video.append(document.createElement("source"));
  const stop = revealWhenReady(video) ?? (() => undefined);
  return {
    stop,
    [Symbol.dispose]: () => {
      stop();
      vi.useRealTimers();
    },
    video,
  };
}

function isShown(video: HTMLVideoElement) {
  return video.dataset.ready !== undefined;
}

test("nothing is shown before the video has a frame", () => {
  using clip = watchVideo(0);

  expect(isShown(clip.video)).toBe(false);
});

test("the video is shown once its first frame has loaded", () => {
  using clip = watchVideo(0);

  clip.video.dispatchEvent(new Event("loadeddata"));

  expect(isShown(clip.video)).toBe(true);
});

test("a video that loaded before the page was interactive is shown at once", () => {
  using clip = watchVideo(2);

  expect(isShown(clip.video)).toBe(true);
});

test("a clip that fails to load still shows its poster", () => {
  using clip = watchVideo(0);

  clip.video.querySelector("source")?.dispatchEvent(new Event("error"));

  expect(isShown(clip.video)).toBe(true);
});

test("a browser that never loads the clip shows the poster after a while", () => {
  using clip = watchVideo(0);

  vi.advanceTimersByTime(REVEAL_FALLBACK_MS - 1);
  expect(isShown(clip.video)).toBe(false);
  vi.advanceTimersByTime(1);
  expect(isShown(clip.video)).toBe(true);
});

test("once unmounted, nothing more happens to the video", () => {
  using clip = watchVideo(0);

  clip.stop();
  clip.video.dispatchEvent(new Event("loadeddata"));
  vi.advanceTimersByTime(REVEAL_FALLBACK_MS);

  expect(isShown(clip.video)).toBe(false);
});

test("without a video there is nothing to watch", () => {
  expect(revealWhenReady(null)).toBeUndefined();
});
