import type { Photo } from "@/lib/placeholder-photos";

type KineticPhotoProps = {
  readonly className: string;
  /** Only the hero photo loads eagerly; everything else is below the fold. */
  readonly eager: boolean;
  readonly photo: Photo;
};

export function KineticPhoto(props: KineticPhotoProps) {
  return (
    <img
      alt={props.photo.alt()}
      className={props.className}
      decoding="async"
      fetchPriority={props.eager ? "high" : "auto"}
      height={props.photo.height}
      loading={props.eager ? "eager" : "lazy"}
      src={props.photo.src}
      width={props.photo.width}
    />
  );
}
