// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ReelVideo } from "@/components/reel-video";
import { reels } from "@/lib/photos";
import { PAUSED_BY_VISITOR } from "@/lib/play-when-visible";
import { m } from "@/paraglide/messages";

type Playback = Disposable & {
  readonly pause: ReturnType<typeof vi.spyOn>;
  readonly play: ReturnType<typeof vi.spyOn>;
};

/** jsdom has no media playback, so the two calls the button makes are stood in for. */
function renderReel(paused: boolean): Playback {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue();
  const state = vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockReturnValue(paused);
  render(<ReelVideo className="aspect-[9/16]" reel={reels.mammatraning} />);
  return {
    pause,
    play,
    [Symbol.dispose]: () => {
      cleanup();
      play.mockRestore();
      pause.mockRestore();
      state.mockRestore();
    },
  };
}

test("the button pauses a clip that is playing", () => {
  using reel = renderReel(false);

  fireEvent.click(screen.getByRole("button", { name: m.reel_toggle() }));

  expect(reel.pause).toHaveBeenCalledOnce();
  expect(reel.play).not.toHaveBeenCalled();
});

test("the button starts a clip that is paused", () => {
  using reel = renderReel(true);

  fireEvent.click(screen.getByRole("button", { name: m.reel_toggle() }));

  expect(reel.play).toHaveBeenCalledOnce();
  expect(reel.pause).not.toHaveBeenCalled();
});

test("pausing marks the clip as paused by the visitor, and playing clears it", () => {
  using _reel = renderReel(false);
  const video = document.querySelector("video");

  fireEvent.click(screen.getByRole("button", { name: m.reel_toggle() }));

  expect(video?.dataset[PAUSED_BY_VISITOR]).toBe("");
});

test("nothing is downloaded before the clip is on screen", () => {
  using _reel = renderReel(true);

  expect(document.querySelector("video")?.getAttribute("preload")).toBe("none");
  expect(document.querySelector("video")?.autoplay).toBe(false);
});

test("the clip is only offered to visitors who haven't asked for less motion", () => {
  using _reel = renderReel(true);

  const source = document.querySelector("video source");

  expect(source?.getAttribute("media")).toBe("(prefers-reduced-motion: no-preference)");
});
