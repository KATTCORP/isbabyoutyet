import type { ReactNode } from "react";

import { ZineUnderline } from "@/components/designs/zine/zine-doodles";
import type { Photo } from "@/lib/photos";

type OverprintProps = {
  readonly text: string;
  /** `paper` knocks the key plate out to paper, for use on a blue flood. */
  readonly tone: "blue" | "paper";
};

/** Text printed twice, the pink plate drifting off the blue one. */
export function Overprint(props: OverprintProps) {
  return (
    <span
      className={props.tone === "paper" ? "zine-overprint zine-overprint--paper" : "zine-overprint"}
    >
      <span aria-hidden="true" className="zine-overprint__plate">
        {props.text}
      </span>
      <span className="zine-overprint__key">{props.text}</span>
    </span>
  );
}

type ZinePhotoProps = {
  readonly className: string;
  /** Hero photos load eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  readonly photo: Photo;
  /**
   * `print` is one of Sofie's photos glued in: natural colour with a light
   * riso tint, so faces stay faces. `duo` runs it through the press, blue
   * shadows on pink, for the small prints without babies in them.
   */
  readonly tone: "duo" | "print";
};

export function ZinePhoto(props: ZinePhotoProps) {
  const toneClass = props.tone === "duo" ? "" : "zine-photo--print";
  return (
    <div className={`zine-photo ${toneClass} ${props.className}`}>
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

type ZineLabelProps = {
  /** Where on the photo it is stuck, and how crooked. */
  readonly className: string;
  readonly text: string;
};

/** A strip from the label maker, stuck straight onto a photo to say who is who. */
export function ZineLabel(props: ZineLabelProps) {
  return <span className={`zine-label ${props.className}`}>{props.text}</span>;
}

type TapeProps = {
  readonly className: string;
};

/** A strip of masking tape; position and tilt it with `className`. */
export function Tape(props: TapeProps) {
  return <span aria-hidden="true" className={`zine-tape ${props.className}`} />;
}

type SectionHeadingProps = {
  readonly children: ReactNode;
  /** Page number in the zine, shown as a stamped tab. */
  readonly page: number;
  readonly title: string;
};

/** A section title: page tab, overprinted heading, marker underline. */
export function SectionHeading(props: SectionHeadingProps) {
  return (
    <div className="relative">
      <p
        aria-hidden="true"
        className="zine-mono inline-block -rotate-3 bg-(--zine-blue) px-2 py-0.5 text-xs font-bold tracking-widest text-(--zine-paper)"
      >
        {String(props.page).padStart(2, "0")}
      </p>
      <h2 className="relative mt-3 font-display text-[clamp(2.6rem,11vw,5.5rem)] leading-[0.86] uppercase">
        <Overprint text={props.title} tone="blue" />
      </h2>
      <ZineUnderline className="-mt-1 h-4 w-48 text-(--zine-pink) sm:w-72" />
      {props.children}
    </div>
  );
}
