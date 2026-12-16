import type { Photo } from "@/lib/photos";
import { PhotoImage } from "@/components/photo-image";

type KineticPhotoProps = {
  readonly className: string;
  readonly photo: Photo;
};

/** One of Sofie's photos. All of them are below the first screen (the hero is her clip), so they load lazily. */
export function KineticPhoto(props: KineticPhotoProps) {
  return <PhotoImage className={props.className} eager={false} photo={props.photo} style={null} />;
}
