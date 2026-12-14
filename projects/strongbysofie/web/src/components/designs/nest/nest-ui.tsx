import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { useId } from "react";
import type { ReactNode } from "react";

import type { Photo } from "@/lib/placeholder-photos";
import { googleMapsUrl } from "@/lib/maps";
import { m } from "@/paraglide/messages";

export type NestIconName =
  | "arrow"
  | "baby"
  | "bag"
  | "calendar"
  | "calendarPlus"
  | "cardio"
  | "check"
  | "glove"
  | "heart"
  | "instagram"
  | "mail"
  | "mobility"
  | "pin"
  | "plus"
  | "strength"
  | "tag";

/** Thin, rounded line drawings on a 24px grid; colour comes from `currentColor`. */
const iconPaths = {
  arrow: <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />,
  baby: (
    <>
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M5.5 20.5c0-3.9 2.9-6.6 6.5-6.6s6.5 2.7 6.5 6.6" />
      <path d="M11 5.2c.5-1 1.6-1.3 2.4-.7" />
    </>
  ),
  bag: (
    <>
      <path d="M5 9h14l-1.1 10.6a1.6 1.6 0 0 1-1.6 1.4H7.7a1.6 1.6 0 0 1-1.6-1.4L5 9Z" />
      <path d="M9 9V7a3 3 0 0 1 6 0v2" />
    </>
  ),
  calendar: (
    <>
      <rect height="15" rx="3" width="16" x="4" y="5.5" />
      <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4M9 15.5l2 2 4-4" />
    </>
  ),
  calendarPlus: (
    <>
      <rect height="15" rx="3" width="16" x="4" y="5.5" />
      <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4M12 13v5M9.5 15.5h5" />
    </>
  ),
  cardio: <path d="M3 12.5h4l2.2-5 4 10 2.3-5H21" />,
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
  mobility: <path d="M3 15c3-6.5 6-6.5 9 0s6 6.5 9 0" />,
  pin: (
    <>
      <path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  strength: <path d="M6.5 8v8M3.5 10v4M17.5 8v8M20.5 10v4M6.5 12h11" />,
  tag: (
    <>
      <path d="M3.5 12.6V5a1.5 1.5 0 0 1 1.5-1.5h7.6l8 8a1.5 1.5 0 0 1 0 2.1l-7 7a1.5 1.5 0 0 1-2.1 0Z" />
      <circle cx="8.2" cy="8.2" r="1.5" />
    </>
  ),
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
      strokeWidth={1.7}
      viewBox="0 0 24 24"
    >
      {iconPaths[props.name]}
    </svg>
  );
}

type NestPhotoProps = {
  /** Size and placement of the circle. */
  readonly className: string;
  /** Hero photos load eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly photo: Photo;
};

/** A photo cropped to a circle. */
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

type SectionHeadingProps = {
  readonly children: ReactNode;
  readonly kicker: string;
  readonly title: string;
};

/** Kicker, heading and an intro, left-aligned. */
export function SectionHeading(props: SectionHeadingProps) {
  return (
    <div>
      <p className="nest-kicker">{props.kicker}</p>
      <h2 className="nest-heading mt-4 text-[clamp(2.1rem,6vw,3.4rem)]">{props.title}</h2>
      {props.children}
    </div>
  );
}

type RingBadgeProps = {
  /** Must position the badge (`absolute …`): the heart centres on it. */
  readonly className: string;
  readonly text: string;
};

/** A round badge with text running around its edge and a heart in the middle. */
export function RingBadge(props: RingBadgeProps) {
  const pathId = useId();
  return (
    <div aria-hidden="true" className={props.className}>
      <svg className="nest-spin size-full" viewBox="0 0 200 200">
        <defs>
          <path d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" id={pathId} />
        </defs>
        <circle cx="100" cy="100" fill="var(--nest-sage)" r="98" />
        <circle
          cx="100"
          cy="100"
          fill="none"
          r="54"
          stroke="var(--nest-eucalyptus)"
          strokeDasharray="1 5"
          strokeLinecap="round"
          strokeWidth="2"
        />
        <text fill="var(--nest-forest-deep)" fontSize="17" fontWeight="600" letterSpacing="1.5">
          <textPath href={`#${pathId}`} lengthAdjust="spacing" textLength="446">
            {props.text}
          </textPath>
        </text>
      </svg>
      <span className="absolute inset-0 m-auto flex size-[42%] items-center justify-center rounded-full bg-(--nest-peach) text-(--nest-rose-ink)">
        <NestIcon className="size-1/2" name="heart" />
      </span>
    </div>
  );
}

type RingsProps = {
  readonly className: string;
};

/** Thin concentric rings with one peach arc: the quiet ornament behind sections. */
export function Rings(props: RingsProps) {
  return (
    <svg aria-hidden="true" className={props.className} fill="none" viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="98" stroke="var(--nest-sage)" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="76" stroke="var(--nest-sage)" strokeWidth="1.2" />
      <circle
        cx="100"
        cy="100"
        r="54"
        stroke="var(--nest-eucalyptus)"
        strokeDasharray="1 6"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <circle
        cx="100"
        cy="100"
        pathLength="100"
        r="87"
        stroke="var(--nest-peach)"
        strokeDasharray="22 78"
        strokeLinecap="round"
        strokeWidth="5"
        transform="rotate(-140 100 100)"
      />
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
      className={`group inline-flex items-start gap-3 ${props.className}`}
      href={googleMapsUrl(props.venue)}
      rel="noopener"
      target="_blank"
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-(--nest-peach-soft) text-(--nest-rose-ink)">
        <NestIcon className="size-5" name="pin" />
      </span>
      <span className="not-italic">
        <span className="block font-semibold underline decoration-(--nest-eucalyptus) decoration-2 underline-offset-4 group-hover:decoration-(--nest-forest)">
          {props.venue.name}
        </span>
        <span className="block text-(--nest-muted)">{props.venue.address}</span>
        <span className="block text-(--nest-muted)">{props.venue.city}</span>
      </span>
    </a>
  );
}
