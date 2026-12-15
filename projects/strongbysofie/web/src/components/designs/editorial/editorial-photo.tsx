import type { Photo } from "@/lib/photos";

/**
 * A photo, optionally with a printed caption under it. The caption is
 * Sofie's own line about the picture, not the alt text, so it is read out
 * too.
 */
export function EditorialPhoto(props: {
  /** The line printed under the photo, or `null` for none. */
  caption: (() => string) | null;
  captionClassName: string;
  className: string;
  /** Classes for the box that clips the photo, e.g. an arched top. */
  frameClassName: string;
  /** Classes for the `<img>`: crop, aspect and object position. */
  imageClassName: string;
  photo: Photo;
}) {
  return (
    <figure className={props.className}>
      <div className={`overflow-hidden ${props.frameClassName}`}>
        <img
          alt={props.photo.alt()}
          className={`block w-full object-cover ${props.imageClassName}`}
          decoding="async"
          height={props.photo.height}
          loading="lazy"
          src={props.photo.src}
          width={props.photo.width}
        />
      </div>
      {props.caption === null ? null : (
        <figcaption className={`ed-caption mt-2.5 ${props.captionClassName}`}>
          {props.caption()}
        </figcaption>
      )}
    </figure>
  );
}

/** Decorative arrow for links that move you along the page. */
export function ArrowIcon(props: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}
