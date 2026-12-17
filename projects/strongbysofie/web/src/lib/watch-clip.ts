import { playWhenVisible } from "@/lib/play-when-visible";
import { revealWhenReady } from "@/lib/reveal-when-ready";

/**
 * The ref callback for a clip over a placeholder: both seams on the one
 * video, playing while on screen ({@link playWhenVisible}) and fading in
 * once it has a frame ({@link revealWhenReady}). Cleans up both.
 */
export function watchClip(video: HTMLVideoElement | null): () => void {
  const stopPlaying = playWhenVisible(video);
  const stopRevealing = revealWhenReady(video);
  return () => {
    stopPlaying?.();
    stopRevealing?.();
  };
}
