import { cn } from "@workspace/ui/lib/utils";

import type { Reel } from "@/lib/photos";
import { watchClip } from "@/lib/watch-clip";

type ReelVideoProps = {
  /** Sizes and shapes the frame; the clip fills it, cropped to fit. */
  readonly className: string;
  readonly reel: Reel;
};

/**
 * One of Sofie's clips filling a frame on the first screen, looping silently
 * with no controls. It starts loading and playing from the server's HTML,
 * before the page is interactive, and pauses while scrolled away. Under it
 * the poster's colours, inlined and blurred, fill the frame on first paint;
 * the video fades in over them once it has a frame (`data-ready`). Visitors who asked for reduced motion get no clip at all, just
 * the poster as a still, shown at once.
 */
export function ReelVideo(props: ReelVideoProps) {
  return (
    <div className={cn("relative isolate overflow-hidden", props.className)}>
      {/*
        The poster's colours from the 18 by 32 pixel copy inlined in the
        HTML, blurred (scaled up so the blur's soft edge stays outside the
        frame): something warm on first paint, before any request.
      */}
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full scale-[1.12] object-cover filter-[blur(18px)_saturate(1.08)_sepia(0.07)_brightness(1.03)]"
        src={props.reel.placeholder}
      />
      <video
        aria-label={props.reel.label()}
        autoPlay
        // With reduced motion there is no clip to wait for: the poster shows as soon as it arrives.
        className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-250 ease-out data-ready:opacity-100 motion-reduce:opacity-100 motion-reduce:transition-none"
        loop
        muted
        playsInline
        poster={props.reel.poster.src}
        preload="auto"
        ref={watchClip}
      >
        <source
          media="(prefers-reduced-motion: no-preference)"
          src={props.reel.src}
          type="video/mp4"
        />
      </video>
    </div>
  );
}
