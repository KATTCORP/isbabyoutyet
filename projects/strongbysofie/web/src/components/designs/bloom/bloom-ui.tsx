import type { Photo } from "@/lib/placeholder-photos";

type BloomArchProps = {
  /**
   * Size, shape and crop, e.g. `w-full [--arch-aspect:0.7] [--focus:40%_30%]`:
   * `--arch-aspect` is width / height, `--focus` the `object-position` that
   * keeps the faces inside the window.
   */
  readonly className: string;
  /** Hero photos load eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  readonly photo: Photo;
};

/** A photo in the design's one frame: an arched window. */
export function BloomArch(props: BloomArchProps) {
  return (
    <div className={`bloom-arch ${props.className}`}>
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
