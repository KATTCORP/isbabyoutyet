import type { ReactNode } from "react";

import type { Photo } from "@/lib/placeholder-photos";

/** Gold focus ring that reads on ink, red, paper and blush alike. */
export const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-(--p-gold) focus-visible:outline-solid";

/** Small slab billing line above a headline ("MAIN EVENT", "THE ARENA"). */
export function Kicker(props: { children: ReactNode; className: string }) {
  return (
    <p className={`poster-slab text-xs tracking-[0.25em] uppercase sm:text-sm ${props.className}`}>
      {props.children}
    </p>
  );
}

/** A photo printed as a two-ink halftone, the way bills were screen-printed. */
export function PosterPhoto(props: {
  className: string;
  eager: boolean;
  photo: Photo;
  tone: "red" | "gold" | "blush";
}) {
  return (
    <div className={`poster-photo ${props.className}`} data-tone={props.tone}>
      <img
        alt={props.photo.alt()}
        decoding="async"
        fetchPriority={props.eager ? "high" : "auto"}
        height={props.photo.height}
        loading={props.eager ? "eager" : "lazy"}
        src={props.photo.src}
        width={props.photo.width}
      />
    </div>
  );
}
