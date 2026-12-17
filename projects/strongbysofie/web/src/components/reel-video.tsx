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
 * the video fades in over them once it has a frame (`data-ready`, styled in
 * `noir.css`). Visitors who asked for reduced motion get no clip at all, just
 * the poster as a still, shown at once.
 */
export function ReelVideo(props: ReelVideoProps) {
  return (
    <div className={`reel-video relative isolate overflow-hidden ${props.className}`}>
      <img
        alt=""
        aria-hidden="true"
        className="reel-video__placeholder"
        src={props.reel.placeholder}
      />
      <video
        aria-label={props.reel.label()}
        autoPlay
        className="reel-video__clip absolute inset-0 size-full object-cover"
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
