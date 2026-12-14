import type { ReactNode } from "react";

import type { Photo } from "@/lib/placeholder-photos";

type BloomPhotoProps = {
  /** Frame shape and size, e.g. `bloom-arch aspect-[4/5]`. */
  readonly className: string;
  /** Hero photos load eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  readonly photo: Photo;
};

/** A photo in a soft frame (arch, round or pebble), warmed a touch. */
export function BloomPhoto(props: BloomPhotoProps) {
  return (
    <div className={`bloom-warm ${props.className}`}>
      <img
        alt={props.photo.alt()}
        decoding="async"
        height={props.photo.height}
        loading={props.eager ? "eager" : "lazy"}
        src={props.photo.src}
        width={props.photo.width}
      />
    </div>
  );
}

type SectionIntroProps = {
  /** Body copy under the heading; `null` for none. */
  readonly children: ReactNode;
  readonly eyebrow: string;
  readonly title: string;
};

/** Eyebrow, serif heading and optional intro, left-aligned. */
export function SectionIntro(props: SectionIntroProps) {
  return (
    <div className="max-w-2xl">
      <p className="bloom-eyebrow">{props.eyebrow}</p>
      <h2 className="bloom-serif mt-4 text-balance text-[clamp(2.25rem,7vw,3.75rem)] leading-[1.05] text-(--bloom-plum)">
        {props.title}
      </h2>
      {props.children}
    </div>
  );
}
