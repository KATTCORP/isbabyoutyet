import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { PhotoImage } from "@/components/photo-image";
import { googleMapsUrl } from "@/lib/maps";
import type { Photo } from "@/lib/photos";
import { m } from "@/paraglide/messages";

/** The brand name as the mood board sets it: one stencilled word, with the byline ruled off under it. */
const WORDMARK = "Strong";
const BYLINE = "by Sofie";

type NoirLogoProps = {
  /** Sets the size: everything in the mark scales with the font size. */
  readonly className: string;
};

export function NoirLogo(props: NoirLogoProps) {
  return (
    <span aria-label={m.app_name()} className={`noir-logo ${props.className}`} role="img">
      <span aria-hidden="true" className="noir-stencil">
        {WORDMARK}
      </span>
      <span aria-hidden="true" className="noir-logo__by">
        <span>{BYLINE}</span>
      </span>
    </span>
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

/** One of Sofie's photos, toned dark and warm (`.noir-photo img`) so it sits in the palette. */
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
