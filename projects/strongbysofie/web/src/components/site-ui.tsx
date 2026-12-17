import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "@workspace/ui/lib/utils";

import { FIGURE_PATH } from "@/components/logo-figure";
import { PhotoImage } from "@/components/photo-image";
import { googleMapsUrl } from "@/lib/maps";
import type { Photo } from "@/lib/photos";
import { m } from "@/paraglide/messages";

/**
 * The public pages' frame (home, booking, the admin's preview of a course
 * card): the theme's black and bone, and the reading size. `site-page`
 * (`styles/app.css`) adds focus rings, selection and anchor offsets.
 */
export const SITE_PAGE =
  "site-page bg-background text-[1.0625rem] leading-[1.6] font-normal text-foreground antialiased";

/** Headings: condensed, bold, capitals; a long word in a narrow column breaks instead of running off. */
export const HEADING = "font-display leading-none text-balance wrap-break-word uppercase";

/** A section's big heading, with `HEADING`. */
export const SECTION_HEADING = "text-[clamp(2.25rem,8.5vw,3.25rem)]";

/** Labels, nav and buttons: small capitals set wide. */
export const CAPS = "text-[0.8125rem] leading-[1.45] font-medium tracking-[0.16em] uppercase";

/**
 * What every button and link on the public pages does when touched, so a
 * new one gets it for free. Hover only where there is a pointer (Tailwind's
 * `hover:` is `@media (hover: hover)`); the press is instant, without the
 * grey tap flash; the focus ring is `.site-page :focus-visible`
 * (`styles/app.css`). Reduced motion keeps the colours, not the move.
 */
const TOUCH =
  "cursor-pointer touch-manipulation select-none [-webkit-tap-highlight-color:transparent]";

/**
 * The button: blush on black, ink on a light page (`bg-primary` follows the
 * surface). A link styled as one; `group-hover:bg-primary-hover` darkens it
 * from a card that is the link. Pressed it darkens and sinks a pixel; while
 * what it opens loads (`data-pending`, see `BookLink`) it stays dark and
 * shows it is busy; disabled it fades and takes no clicks.
 */
export const BUTTON = cn(
  TOUCH,
  "inline-flex min-h-[2.875rem] items-center justify-center gap-[0.6rem] bg-primary px-[1.6rem] py-2 text-center text-[0.8125rem] leading-[1.2] font-semibold tracking-[0.16em] text-primary-foreground uppercase transition-colors duration-150 ease-[ease] hover:bg-primary-hover active:bg-primary-hover active:transition-none motion-safe:active:translate-y-px",
  "data-pending:cursor-progress data-pending:bg-primary-hover",
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
);

/** The quieter button: an outline in the text's colour, blush when pointed at or pressed. */
export const LINE_BUTTON = cn(
  BUTTON,
  "border-[1.5px] border-current bg-transparent text-inherit hover:bg-blush hover:text-ink active:bg-blush active:text-ink data-pending:bg-blush data-pending:text-ink",
);

/** A link in running text: underlined in deep blush, in the text's colour when pointed at or pressed. */
export const TEXT_LINK =
  "underline decoration-blush-deep decoration-[1.5px] underline-offset-[5px] [-webkit-tap-highlight-color:transparent] hover:decoration-current active:decoration-current active:decoration-2";

/** A link set apart under something (the calendar, the questions): underlined in the page's rule colour. */
export const QUIET_LINK = cn(
  TOUCH,
  "inline-flex min-h-11 items-center text-[0.9375rem] underline decoration-border decoration-[1.5px] underline-offset-[5px] hover:decoration-current active:decoration-current active:decoration-2",
);

/**
 * The arrow at the end of a "Boka": a spinner instead while the page it
 * opens loads (a `group` link with `data-pending`), still when motion is
 * unwelcome.
 */
export function PendingArrow() {
  return (
    <>
      <LineIcon className="size-4 group-data-pending:hidden" name="arrow" />
      <Spinner
        aria-hidden="true"
        className="hidden size-4 group-data-pending:block motion-reduce:animate-none"
        role={undefined}
      />
    </>
  );
}

/** A part of a page under a heavy ink rule, like a course on the home page. */
export const SECTION_RULE = "border-t-[3px] border-ink pt-[0.9rem]";

/** Something kind to know, set apart on blush. */
export const ASIDE = "bg-blush px-4 py-[0.8rem] text-base leading-[1.45]";

/** A second fact on the same line, after a middle dot. */
export const DOT_BEFORE = "before:mx-[0.45em] before:content-['·']";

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

type LogoProps = {
  /** Sets the width; the mark keeps its proportions. */
  readonly className: string;
};

/**
 * The logo from the mood board, redrawn: STRONG in slit block letters with a
 * fighter standing in for the O, and "by Sofie" ruled off underneath. One
 * colour, taken from the text colour around it.
 */
export function Logo(props: LogoProps) {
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

type PhotoFrameProps = {
  /** The frame's size and place. */
  readonly className: string;
  /** `false` waits for the scroll. The hero photo passes its `sizes` and loads at once. */
  readonly eager: string | false;
  /** Where the crop centres, as a Tailwind `object-*` class (and any filter). */
  readonly imageClassName: string;
  readonly photo: Photo;
};

/** One of Sofie's photos in a square-cornered frame, in its own colours. */
export function PhotoFrame(props: PhotoFrameProps) {
  return (
    <div className={cn("overflow-hidden bg-coal", props.className)}>
      <PhotoImage
        className={cn("block size-full object-cover", props.imageClassName)}
        eager={props.eager}
        photo={props.photo}
        style={null}
      />
    </div>
  );
}

type IconName = "arrow" | "growth" | "heart" | "people" | "weight";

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
} as const satisfies Record<IconName, ReactNode>;

type LineIconProps = {
  readonly className: string;
  readonly name: IconName;
};

export function LineIcon(props: LineIconProps) {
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
      aria-label={m.venue_maps_label({ place: props.venue.name })}
      className={cn(TEXT_LINK, props.className)}
      href={googleMapsUrl(props.venue)}
      rel="noopener"
      target="_blank"
    >
      <span className="block font-medium">{props.venue.name}</span>
      <span className="block">
        {m.venue_address({ address: props.venue.address, city: props.venue.city })}
      </span>
    </a>
  );
}

/** A question folded away: ruled off below, its answer under a plus that becomes a minus. */
export const FOLD = "group border-b border-border";

export const FOLD_SUMMARY =
  "flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-[0.9rem] text-[1.125rem] leading-[1.35] font-medium select-none [-webkit-tap-highlight-color:transparent] hover:text-muted-foreground active:text-muted-foreground [&::-webkit-details-marker]:hidden";

/** The upright stroke lies down when the fold opens. */
export function FoldSign() {
  return (
    <span
      aria-hidden="true"
      className="relative size-[0.9rem] shrink-0 before:absolute before:top-1/2 before:left-0 before:h-[1.5px] before:w-full before:bg-current after:absolute after:top-1/2 after:left-0 after:h-[1.5px] after:w-full after:rotate-90 after:bg-current group-open:after:rotate-none"
    />
  );
}
