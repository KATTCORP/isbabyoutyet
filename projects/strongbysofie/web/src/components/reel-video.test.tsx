// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ReelVideo } from "@/components/reel-video";
import { reels } from "@/lib/photos";

type Rendered = Disposable & {
  readonly frame: HTMLElement;
  readonly video: HTMLVideoElement;
};

/** jsdom has neither IntersectionObserver nor media playback, so both are stood in for. */
function renderReel(): Rendered {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect() {}
      observe() {}
    },
  );
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const view = render(<ReelVideo className="aspect-[9/16]" reel={reels.mammatraning} />);
  const video = view.container.querySelector("video");
  if (video === null) {
    throw new Error("no video");
  }
  return {
    frame: view.container,
    [Symbol.dispose]: () => {
      cleanup();
      play.mockRestore();
      vi.unstubAllGlobals();
    },
    video,
  };
}

test("the clip starts loading and playing from the HTML, without waiting for scripts", () => {
  using reel = renderReel();

  expect(reel.video.autoplay).toBe(true);
  expect(reel.video.getAttribute("preload")).toBe("auto");
  expect(reel.video.getAttribute("poster")).toBe(reels.mammatraning.poster.src);
});

test("the clip has no controls of its own: nothing to press over the first screen", () => {
  using _reel = renderReel();

  expect(screen.queryByRole("button")).toBeNull();
});

test("the poster's colours are inlined under the clip, hidden from screen readers", () => {
  using reel = renderReel();

  const placeholder = reel.frame.querySelector("img");

  expect(placeholder?.getAttribute("src")).toBe(reels.mammatraning.placeholder);
  expect(placeholder?.getAttribute("src")).toMatch(/^data:image\/webp;base64,/);
  expect(placeholder?.getAttribute("aria-hidden")).toBe("true");
  expect(screen.queryByRole("img")).toBeNull();
});

test("the clip fades in once it has a frame", () => {
  using reel = renderReel();
  expect(reel.video.dataset.ready).toBeUndefined();

  reel.video.dispatchEvent(new Event("loadeddata"));

  expect(reel.video.dataset.ready).toBe("");
});

test("the clip is only offered to visitors who haven't asked for less motion", () => {
  using reel = renderReel();

  const source = reel.video.querySelector("source");

  expect(source?.getAttribute("media")).toBe("(prefers-reduced-motion: no-preference)");
});
