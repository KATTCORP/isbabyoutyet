// @vitest-environment jsdom
import { expect, test, vi } from "vitest";

import { PAUSED_BY_VISITOR, playWhenVisible } from "@/lib/play-when-visible";

type Watched = Disposable & {
  readonly pause: ReturnType<typeof vi.fn>;
  readonly play: ReturnType<typeof vi.fn>;
  /** Scrolls the clip into view (`true`) or out of it (`false`). */
  readonly scroll: (visible: boolean) => void;
  readonly video: HTMLVideoElement;
};

/** jsdom has neither IntersectionObserver nor media playback, so both are stood in for. */
function watchClip(): Watched {
  let report: (visible: boolean) => void = () => undefined;
  const disconnect = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: ReadonlyArray<{ isIntersecting: boolean }>) => void) {
        report = (visible) => {
          callback([{ isIntersecting: visible }]);
        };
      }
      disconnect = disconnect;
      observe() {}
    },
  );
  const video = document.createElement("video");
  const play = vi.fn().mockResolvedValue(undefined);
  const pause = vi.fn();
  video.play = play;
  video.pause = pause;
  const stop = playWhenVisible(video);
  return {
    pause,
    play,
    scroll: (visible) => {
      report(visible);
    },
    [Symbol.dispose]: () => {
      stop?.();
      vi.unstubAllGlobals();
    },
    video,
  };
}

test("a clip plays when it scrolls into view and pauses when it leaves", () => {
  using clip = watchClip();

  expect(clip.play).not.toHaveBeenCalled();
  clip.scroll(true);
  expect(clip.play).toHaveBeenCalledOnce();
  clip.scroll(false);
  expect(clip.pause).toHaveBeenCalledOnce();
});

test("a clip the visitor paused stays paused when it scrolls back into view", () => {
  using clip = watchClip();
  clip.video.dataset[PAUSED_BY_VISITOR] = "";

  clip.scroll(true);

  expect(clip.play).not.toHaveBeenCalled();
});
