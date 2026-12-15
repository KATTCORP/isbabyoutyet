import type { Photo } from "@/lib/placeholder-photos";

/**
 * A photo, optionally with a print-style credit line. The caption repeats the
 * alt text, so it is hidden from screen readers to avoid reading it twice.
 */
export function EditorialPhoto(props: {
  captionClassName: string | null;
  className: string;
  eager: boolean;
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
          fetchPriority={props.eager ? "high" : "auto"}
          height={props.photo.height}
          loading={props.eager ? "eager" : "lazy"}
          src={props.photo.src}
          width={props.photo.width}
        />
      </div>
      {props.captionClassName === null ? null : (
        <figcaption aria-hidden="true" className={`ed-caption mt-2 ${props.captionClassName}`}>
          {props.photo.alt()}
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
