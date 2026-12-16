import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { FIGURE_PATH } from "@/components/designs/noir/noir-logo-figure";
import { PhotoImage } from "@/components/photo-image";
import { googleMapsUrl } from "@/lib/maps";
import type { Photo } from "@/lib/photos";
import { m } from "@/paraglide/messages";

/** Ruled off under the word, in wide capitals. The word itself is drawn. */
const BYLINE = "BY SOFIE";

/**
 * The letters of STRONG as the mood board draws them: solid blocks, each cut
 * by one or two thin slits. On a 410 by 100 grid; slits are subtracted with
 * the even-odd rule. The O is drawn apart: a frame with the fighter in it.
 */
const LETTERS = [
  // S
  "M0 0h65v100h-65z M32 30.5h33v4.5h-33z M0 65.5h32.5v4.5h-32.5z",
  // T
  "M69.5 0h61.5v27h-15.5v73h-30.5v-73h-15.5z",
  // R
  "M135.5 0h65v100h-65z M166 27.5h4.5v15.5h-4.5z M166 81.5h4.5v18.5h-4.5z M191.5 65.5h9v4.5h-9z",
  // N
  "M273 0h66v100h-66z M304 30.5h4.5v69.5h-4.5z",
  // G
  "M344 0h66v100h-66z M374.5 30.5h35.5v4.5h-31v34.5h-4.5z",
].join(" ");

/** Fits the traced figure (816 by 1280) into the O's frame, head against its top edge. */
const FIGURE_TRANSFORM = "translate(206.5 3.6) scale(0.0739)";

type NoirLogoProps = {
  /** Sets the width; the mark keeps its proportions. */
  readonly className: string;
};

/**
 * The logo from the mood board, redrawn: STRONG in slit block letters with a
 * fighter standing in for the O, and "by Sofie" ruled off underneath. One
 * colour, taken from the text colour around it.
 */
export function NoirLogo(props: NoirLogoProps) {
  return (
    <svg
      aria-label={m.app_name()}
      className={props.className}
      fill="currentColor"
      role="img"
      viewBox="0 0 410 128"
    >
      <path d={LETTERS} fillRule="evenodd" />
      <rect fill="none" height="99" stroke="currentColor" width="62.5" x="205.5" y="0.5" />
      <path d={FIGURE_PATH} transform={FIGURE_TRANSFORM} />
      <rect height="1" width="114" x="0" y="118.5" />
      <rect height="1" width="114" x="296" y="118.5" />
      <text
        aria-hidden="true"
        fontSize="13.5"
        fontWeight="500"
        letterSpacing="9"
        textAnchor="middle"
        x="209.5"
        y="123.6"
      >
        {BYLINE}
      </text>
    </svg>
  );
}

type NoirPhotoProps = {
  /** The frame's size and place. */
  readonly className: string;
  /** `false` waits for the scroll. The hero photo passes its `sizes` and loads at once. */
  readonly eager: string | false;
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly photo: Photo;
};

/** One of Sofie's photos in a square-cornered frame, in its own colours. */
export function NoirPhoto(props: NoirPhotoProps) {
  return (
    <div className={`noir-photo ${props.className}`}>
      <PhotoImage
        className={props.imageClassName}
        eager={props.eager}
        photo={props.photo}
        style={null}
      />
    </div>
  );
}

type NoirIconName = "arrow" | "growth" | "heart" | "people" | "weight";

/** Thin line drawings on a 24px grid; colour comes from `currentColor`. */
const iconPaths = {
  arrow: <path d="M4 12h16M14 6l6 6-6 6" />,
  growth: (
    <>
      <path d="M4 20V15M9 20V12M14 20V9M19 20V11" />
      <path d="M4 10.5 9 7l4 1.5L19.5 3.5M15.5 3.5h4v4" />
    </>
  ),
  heart: (
    <path d="M12 20.5S3.5 15.5 3.5 9.3A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8.5 1.9c0 6.2-8.5 11.2-8.5 11.2Z" />
  ),
  people: (
    <>
      <circle cx="12" cy="7" r="3" />
      <path d="M6.5 19.5v-1.5a5.5 5.5 0 0 1 11 0v1.5Z" />
      <circle cx="4.8" cy="9.5" r="2" />
      <circle cx="19.2" cy="9.5" r="2" />
      <path d="M1.5 18v-.8a3.3 3.3 0 0 1 3.3-3.3M22.5 18v-.8a3.3 3.3 0 0 0-3.3-3.3" />
    </>
  ),
  weight: (
    <>
      <path d="M8.5 12h7" />
      <rect height="10" rx="1.2" width="3" x="5.5" y="7" />
      <rect height="10" rx="1.2" width="3" x="15.5" y="7" />
      <path d="M3 9.5v5M21 9.5v5" />
    </>
  ),
} as const satisfies Record<NoirIconName, ReactNode>;

type NoirIconProps = {
  readonly className: string;
  readonly name: NoirIconName;
};

export function NoirIcon(props: NoirIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.25}
      viewBox="0 0 24 24"
    >
      {iconPaths[props.name]}
    </svg>
  );
}

type MapsLinkProps = {
  readonly className: string;
  readonly venue: CourseVenue;
};

/** A venue's name and address as one plain link, opening Google Maps in a new tab. */
export function MapsLink(props: MapsLinkProps) {
  return (
    <a
      aria-label={m.design_noir_maps_label({ place: props.venue.name })}
      className={`noir-link ${props.className}`}
      href={googleMapsUrl(props.venue)}
      rel="noopener"
      target="_blank"
    >
      <span className="block font-medium">{props.venue.name}</span>
      <span className="block">
        {m.design_noir_address({ address: props.venue.address, city: props.venue.city })}
      </span>
    </a>
  );
}
