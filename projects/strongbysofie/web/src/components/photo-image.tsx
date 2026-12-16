import type { CSSProperties } from "react";

import { photoSources } from "@/lib/photo-url";
import type { Photo } from "@/lib/photos";

type PhotoImageProps = {
  /** Classes for the `<img>` itself: crop and `object-position`. May be empty. */
  readonly className: string;
  /**
   * `false` for a photo below the first screen: it loads when it scrolls near,
   * at the width its box turns out to have. A photo in the first screen passes
   * its `sizes` instead (how wide it is shown, e.g. `(min-width: 64rem) 40vw, 60vw`)
   * and loads at once.
   */
  readonly eager: string | false;
  readonly photo: Photo;
  readonly style: CSSProperties | null;
};

/** For browsers that don't yet size a lazy image from its box (`sizes="auto"`). */
const LAZY_SIZES = "auto, (min-width: 64rem) 50vw, 100vw";

/**
 * Every photo on the site goes through here, so there is one place that
 * decides where the pixels come from (`photoSources`): the designs never build
 * image URLs themselves.
 */
export function PhotoImage(props: PhotoImageProps) {
  const sources = photoSources(props.photo, import.meta.env.PROD);
  const isEager = props.eager !== false;
  const sizes = props.eager === false ? LAZY_SIZES : props.eager;
  return (
    <img
      alt={props.photo.alt()}
      className={props.className === "" ? undefined : props.className}
      decoding="async"
      fetchPriority={isEager ? "high" : "auto"}
      height={props.photo.height}
      loading={isEager ? "eager" : "lazy"}
      sizes={sources.srcSet === null ? undefined : sizes}
      src={sources.src}
      srcSet={sources.srcSet ?? undefined}
      style={props.style ?? undefined}
      width={props.photo.width}
    />
  );
}
