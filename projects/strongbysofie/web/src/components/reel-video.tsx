import type { Reel } from "@/lib/photos";
import { PAUSED_BY_VISITOR, playWhenVisible } from "@/lib/play-when-visible";
import { m } from "@/paraglide/messages";

type ReelVideoProps = {
  /** Sizes and shapes the frame; the clip fills it, cropped to fit. */
  readonly className: string;
  readonly reel: Reel;
};

function togglePlayback(frame: Element | null) {
  const video = frame?.querySelector("video");
  if (!video) {
    return;
  }
  if (video.paused) {
    delete video.dataset[PAUSED_BY_VISITOR];
    video.play().catch(() => undefined);
    return;
  }
  video.dataset[PAUSED_BY_VISITOR] = "";
  video.pause();
}

/**
 * One of Sofie's clips, looping silently in a frame while it is on screen and
 * not downloaded before it first scrolls into view. The clip is only offered
 * to visitors who haven't asked for reduced motion; they get the first frame
 * as a still, and no pause button since nothing moves.
 */
export function ReelVideo(props: ReelVideoProps) {
  return (
    <div className={`relative isolate overflow-hidden ${props.className}`}>
      <video
        aria-label={props.reel.label()}
        className="absolute inset-0 size-full object-cover"
        loop
        muted
        playsInline
        poster={props.reel.poster.src}
        preload="none"
        ref={playWhenVisible}
      >
        <source
          media="(prefers-reduced-motion: no-preference)"
          src={props.reel.src}
          type="video/mp4"
        />
      </video>
      <button
        aria-label={m.reel_toggle()}
        className="absolute right-2 bottom-2 grid size-11 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 motion-reduce:hidden"
        onClick={(event) => {
          togglePlayback(event.currentTarget.parentElement);
        }}
        type="button"
      >
        <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M3 5v14l8-7zM14 5h3v14h-3zM19 5h3v14h-3z" />
        </svg>
      </button>
    </div>
  );
}
