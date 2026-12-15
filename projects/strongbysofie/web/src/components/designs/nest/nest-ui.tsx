import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { useId } from "react";
import type { ReactNode } from "react";

import { googleMapsUrl } from "@/lib/maps";
import type { Photo } from "@/lib/photos";
import { m } from "@/paraglide/messages";

type NestIconName = "arrow" | "check" | "glove" | "heart" | "instagram" | "mail" | "pin" | "plus";

/** Rounded line drawings on a 24px grid; colour comes from `currentColor`. */
const iconPaths = {
  arrow: <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />,
  check: <path d="m5.5 12.5 4 4 9-9" />,
  glove: (
    <>
      <path d="M7.5 20.5v-3.6c-1.8-.9-2.8-2.6-2.8-4.7V9.3A5.3 5.3 0 0 1 10 4h3.2a5.3 5.3 0 0 1 5.3 5.3v3.2c0 2-1 3.6-2.6 4.4v3.6Z" />
      <path d="M4.8 11.8c1.6-.8 3.4-.5 4.6.7M7.5 17h8.4" />
    </>
  ),
  heart: (
    <path d="M12 20s-7.5-4.5-7.5-10A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10Z" />
  ),
  instagram: (
    <>
      <rect height="17" rx="5" width="17" x="3.5" y="3.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="16.9" cy="7.1" fill="currentColor" r="0.6" />
    </>
  ),
  mail: (
    <>
      <rect height="13" rx="3" width="18" x="3" y="5.5" />
      <path d="m4 7.5 8 6 8-6" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
} as const satisfies Record<NestIconName, ReactNode>;

type NestIconProps = {
  readonly className: string;
  readonly name: NestIconName;
};

export function NestIcon(props: NestIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
    >
      {iconPaths[props.name]}
    </svg>
  );
}

type NestPhotoProps = {
  /** Size and placement. A square box gives a circle, a tall one a capsule. */
  readonly className: string;
  /** Hero photos load eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly photo: Photo;
};

/** A photo cropped to a circle, or to a capsule when its box is taller than wide. */
export function NestPhoto(props: NestPhotoProps) {
  return (
    <div className={`nest-photo ${props.className}`}>
      <img
        alt={props.photo.alt()}
        className={props.imageClassName}
        decoding="async"
        height={props.photo.height}
        loading={props.eager ? "eager" : "lazy"}
        src={props.photo.src}
        width={props.photo.width}
      />
    </div>
  );
}

type RingTextProps = {
  /** Sizes and places the ring; the words run just inside its edge. */
  readonly className: string;
  /** Ends with its own separator, since it repeats around the ring. */
  readonly text: string;
};

/**
 * About how many characters fill the ring at its type size, so the phrase
 * repeats a whole number of times and `textLength` only has to nudge it.
 */
const RING_CHARACTERS = 124;

/** Words running slowly around a circle, to wrap around a photo disc. */
export function RingText(props: RingTextProps) {
  const pathId = useId();
  return (
    <svg aria-hidden="true" className={`nest-spin ${props.className}`} viewBox="0 0 200 200">
      <defs>
        <path d="M100,100 m-91,0 a91,91 0 1,1 182,0 a91,91 0 1,1 -182,0" id={pathId} />
      </defs>
      <text fill="currentColor" fontSize="10.8" fontWeight="700">
        <textPath href={`#${pathId}`} lengthAdjust="spacing" textLength="568">
          {props.text.repeat(Math.max(1, Math.round(RING_CHARACTERS / props.text.length)))}
        </textPath>
      </text>
    </svg>
  );
}

type MapsLinkProps = {
  readonly className: string;
  readonly venue: CourseVenue;
};

/** A venue's name and address, opening Google Maps in a new tab. */
export function MapsLink(props: MapsLinkProps) {
  return (
    <a
      aria-label={m.design_nest_maps_label({ place: props.venue.name })}
      className={`group inline-flex items-start gap-3 rounded-2xl ${props.className}`}
      href={googleMapsUrl(props.venue)}
      rel="noopener"
      target="_blank"
    >
      <span className="nest-maps__pin mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full bg-(--nest-forest-deep) text-(--nest-cream) group-hover:bg-(--nest-forest)">
        <NestIcon className="size-5" name="pin" />
      </span>
      <span className="nest-maps__lines leading-snug">
        <span className="nest-link block font-bold">{props.venue.name}</span>
        <span className="mt-0.5 block">{props.venue.address}</span>
        <span className="block">{props.venue.city}</span>
      </span>
    </a>
  );
}
