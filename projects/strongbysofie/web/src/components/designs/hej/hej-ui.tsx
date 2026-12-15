import type { Photo } from "@/lib/placeholder-photos";

type HejPhotoProps = {
  /** Frame shape, size and shadow colour, e.g. `hej-shape--pill aspect-square`. */
  readonly className: string;
  /** The hero photo loads eagerly; everything else waits for the scroll. */
  readonly eager: boolean;
  /** Where the crop looks, e.g. `object-[50%_25%]`, so faces stay in the shape. */
  readonly imgClassName: string;
  readonly photo: Photo;
};

/** A photo in a round shape with a thick ink outline and a solid offset shadow. */
export function HejPhoto(props: HejPhotoProps) {
  return (
    <div className={`hej-shape ${props.className}`}>
      <img
        alt={props.photo.alt()}
        className={props.imgClassName}
        decoding="async"
        height={props.photo.height}
        loading={props.eager ? "eager" : "lazy"}
        src={props.photo.src}
        width={props.photo.width}
      />
    </div>
  );
}

const SCALLOPS = 12;

type Point = {
  readonly x: string;
  readonly y: string;
};

/** Twelve bumps around a disc; rounded so server and browser print the same numbers. */
const scallopPoints: ReadonlyArray<Point> = Array.from({ length: SCALLOPS }, (_, index) => {
  const angle = (index / SCALLOPS) * Math.PI * 2;
  return {
    x: (100 + Math.cos(angle) * 76).toFixed(2),
    y: (100 + Math.sin(angle) * 76).toFixed(2),
  };
});

type HejScallopProps = {
  readonly className: string;
  readonly label: string;
};

/** A round, scalloped sticker set at an angle, like the ones on a baby book. */
export function HejScallop(props: HejScallopProps) {
  return (
    <p className={`hej-scallop ${props.className}`}>
      <svg aria-hidden="true" viewBox="0 0 200 200">
        <g fill="var(--hej-ink)" transform="translate(5 7)">
          <circle cx="100" cy="100" r="84" />
          {scallopPoints.map((point) => (
            <circle cx={point.x} cy={point.y} key={`${point.x}-${point.y}`} r="26" />
          ))}
        </g>
        <g fill="var(--hej-ink)">
          <circle cx="100" cy="100" r="84" />
          {scallopPoints.map((point) => (
            <circle cx={point.x} cy={point.y} key={`${point.x}-${point.y}`} r="26" />
          ))}
        </g>
        <g fill="var(--hej-sticker, var(--hej-lilac))">
          <circle cx="100" cy="100" r="80" />
          {scallopPoints.map((point) => (
            <circle cx={point.x} cy={point.y} key={`${point.x}-${point.y}`} r="22" />
          ))}
        </g>
      </svg>
      <span>{props.label}</span>
    </p>
  );
}
