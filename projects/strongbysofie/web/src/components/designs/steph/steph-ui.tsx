import type { CourseVenue } from "@strongbysofie/backend/src/courses";

import { PhotoImage } from "@/components/photo-image";
import { googleMapsUrl } from "@/lib/maps";
import type { Photo } from "@/lib/photos";
import { m } from "@/paraglide/messages";

type StephPhotoProps = {
  /** The frame's size and proportions. */
  readonly className: string;
  /** `false` waits for the scroll. The hero photo passes its `sizes` and loads at once. */
  readonly eager: string | false;
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly photo: Photo;
};

/** Every photo in this design: one soft-cornered frame, no borders, no overlap. */
export function StephPhoto(props: StephPhotoProps) {
  return (
    <div className={`steph-photo ${props.className}`}>
      <PhotoImage
        className={props.imageClassName}
        eager={props.eager}
        photo={props.photo}
        style={null}
      />
    </div>
  );
}

type ArrowProps = {
  readonly className: string;
};

export function Arrow(props: ArrowProps) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.75}
      viewBox="0 0 24 24"
    >
      <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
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
      aria-label={m.design_steph_maps_label({ place: props.venue.name })}
      className={`steph-link ${props.className}`}
      href={googleMapsUrl(props.venue)}
      rel="noopener"
      target="_blank"
    >
      <span className="block">{props.venue.name}</span>
      <span className="block font-normal">
        {m.design_steph_address({ address: props.venue.address, city: props.venue.city })}
      </span>
    </a>
  );
}
