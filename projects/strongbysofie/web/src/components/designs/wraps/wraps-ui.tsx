import type { ReactNode } from "react";

import { WrapCross, WrapRun } from "@/components/designs/wraps/wraps-ribbon";
import type { WrapSide } from "@/components/designs/wraps/wraps-ribbon";
import type { Photo } from "@/lib/placeholder-photos";

type WrapsPhotoProps = {
  /** Frame shape, size and crop, e.g. `wraps-photo--soft aspect-[4/3] [&_img]:object-[50%_30%]`. */
  readonly className: string;
  /** Hero photos load eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  readonly photo: Photo;
};

/** A photo in a soft rounded frame. */
export function WrapsPhoto(props: WrapsPhotoProps) {
  return (
    <div className={`wraps-photo ${props.className}`}>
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

type WrapsSectionProps = {
  readonly children: ReactNode;
  /** Background and spacing of the full-width section. */
  readonly className: string;
  /** Sweep the ribbon over to the other margin at the bottom of the section. */
  readonly cross: boolean;
  readonly id: string | null;
  /** The margin the ribbon runs down beside this section. */
  readonly run: WrapSide;
};

/** A full-width section with the ribbon beside it and its content in the page column. */
export function WrapsSection(props: WrapsSectionProps) {
  return (
    <section className={`relative scroll-mt-4 ${props.className}`} id={props.id ?? undefined}>
      <WrapRun hasCross={props.cross} side={props.run} />
      <div className="relative z-10 mx-auto max-w-6xl px-6 sm:px-8">{props.children}</div>
      {props.cross ? <WrapCross from={props.run} /> : null}
    </section>
  );
}

type IconProps = {
  readonly className: string;
};

type LineIconProps = IconProps & {
  readonly children: ReactNode;
};

/** A rounded line drawing on a 24px grid; colour comes from `currentColor`. */
function LineIcon(props: LineIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2.4}
      viewBox="0 0 24 24"
    >
      {props.children}
    </svg>
  );
}

function ArrowIcon(props: IconProps) {
  return (
    <LineIcon className={props.className}>
      <path d="M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5" />
    </LineIcon>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <LineIcon className={props.className}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </LineIcon>
  );
}

export function InstagramIcon(props: IconProps) {
  return (
    <LineIcon className={props.className}>
      <rect height="17" rx="5" width="17" x="3.5" y="3.5" />
      <circle cx="12" cy="12" r="3.8" />
      <path d="M16.9 7.1h.01" />
    </LineIcon>
  );
}

export function MailIcon(props: IconProps) {
  return (
    <LineIcon className={props.className}>
      <rect height="14" rx="3" width="18" x="3" y="5" />
      <path d="m4 7.5 8 6 8-6" />
    </LineIcon>
  );
}

/** The hook side of a velcro-tab button, with its arrow. */
export function TabHook() {
  return (
    <span aria-hidden="true" className="wraps-tab__hook">
      <ArrowIcon className="size-5" />
    </span>
  );
}
