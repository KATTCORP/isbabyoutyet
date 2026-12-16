import type { Photo } from "@/lib/photos";
import { PhotoImage } from "@/components/photo-image";

type BloomArchProps = {
  /**
   * Size, shape and crop, e.g. `w-full [--arch-aspect:0.7] [--focus:40%_30%]`:
   * `--arch-aspect` is width / height, `--focus` the `object-position` that
   * keeps the faces inside the window.
   */
  readonly className: string;
  /** `false` waits for the scroll. The hero photo passes its `sizes` and loads at once. */
  readonly eager: string | false;
  readonly photo: Photo;
};

/** A photo in the design's one frame: an arched window. */
export function BloomArch(props: BloomArchProps) {
  return (
    <div className={`bloom-arch ${props.className}`}>
      <PhotoImage className="" eager={props.eager} photo={props.photo} style={null} />
    </div>
  );
}
