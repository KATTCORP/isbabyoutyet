import type { Photo } from "@/lib/photos";

type KineticPhotoProps = {
  readonly className: string;
  readonly photo: Photo;
};

/** One of Sofie's photos. All of them are below the first screen (the hero is her clip), so they load lazily. */
export function KineticPhoto(props: KineticPhotoProps) {
  return (
    <img
      alt={props.photo.alt()}
      className={props.className}
      decoding="async"
      height={props.photo.height}
      loading="lazy"
      src={props.photo.src}
      width={props.photo.width}
    />
  );
}
