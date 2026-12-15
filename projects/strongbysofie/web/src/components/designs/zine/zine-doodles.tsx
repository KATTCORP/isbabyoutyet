/**
 * Hand-drawn felt-tip doodles. All decorative: `aria-hidden`, inked in
 * `currentColor`; the underline and the loop draw themselves on
 * (`.zine-draw`) when motion is welcome.
 */

type DoodleProps = {
  readonly className: string;
};

/** A scribbled double underline, stretched to its box. */
export function ZineUnderline(props: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      className={`zine-draw ${props.className}`}
      fill="none"
      preserveAspectRatio="none"
      viewBox="0 0 300 24"
    >
      <path
        d="M4 14 C 60 6, 120 4, 296 9 M 18 20 C 90 13, 180 12, 280 16"
        pathLength={1}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={5}
      />
    </svg>
  );
}

/** A loose marker loop, for circling something important. */
export function ZineCircle(props: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      className={`zine-draw ${props.className}`}
      fill="none"
      preserveAspectRatio="none"
      viewBox="0 0 200 100"
    >
      <path
        d="M120 8 C 60 2, 8 22, 10 52 C 12 84, 70 96, 120 92 C 170 88, 196 66, 190 42 C 184 18, 140 6, 92 12"
        pathLength={1}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={4}
      />
    </svg>
  );
}

export function ZineHeart(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 48 44">
      <path
        d="M24 41 C 8 30, 2 20, 4 12 C 6 3, 18 0, 24 11 C 30 0, 43 3, 44 13 C 46 22, 38 31, 24 41 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** A six-point burst, the riso "star". */
export function ZineStar(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 40 40">
      <path
        d="M20 1 L24 15 L38 10 L27 20 L38 30 L24 25 L20 39 L16 25 L2 30 L13 20 L2 10 L16 15 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** A wobbly checkbox with a fat marker tick. */
export function ZineCheck(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} fill="none" viewBox="0 0 40 40">
      <path
        d="M5 7 C 14 5, 26 6, 34 5 C 35 15, 34 26, 35 35 C 25 34, 14 36, 6 35 C 5 25, 6 15, 5 7 Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth={2.5}
      />
      <path
        className="text-(--zine-pink)"
        d="M10 20 L 18 29 L 38 2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={5}
      />
    </svg>
  );
}

export function ZineScissors(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} fill="none" viewBox="0 0 48 32">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth={3} />
      <circle cx="8" cy="24" r="6" stroke="currentColor" strokeWidth={3} />
      <path
        d="M13 11 L 46 26 M 13 21 L 46 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={3}
      />
    </svg>
  );
}

/** A map pin, scribbled. */
export function ZinePin(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 32 44">
      <path
        d="M16 43 C 10 32, 3 24, 3 15 C 3 7, 9 2, 16 2 C 23 2, 29 7, 29 15 C 29 24, 22 32, 16 43 Z"
        fill="currentColor"
      />
      <circle cx="16" cy="15" fill="var(--zine-paper)" r="5" />
    </svg>
  );
}

/** The yellow plate's sun stamp: a wobbly disc with felt-tip rays. */
export function ZineSun(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 120 120">
      <path
        d="M60 31 C 77 30, 90 43, 89 60 C 89 77, 76 90, 60 89 C 43 90, 30 77, 31 60 C 30 43, 44 30, 60 31 Z"
        fill="currentColor"
      />
      <path
        d="M60 6 L 61 20 M 87 14 L 80 26 M 106 33 L 94 40 M 114 60 L 100 61 M 106 88 L 94 81 M 86 107 L 80 95 M 60 114 L 59 100 M 33 106 L 40 94 M 14 87 L 26 80 M 6 60 L 20 59 M 14 33 L 26 40 M 34 13 L 40 26"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={6}
      />
    </svg>
  );
}

/** A baby's face in three felt-tip strokes and a curl, for the sticker. */
export function ZineBabyFace(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} fill="none" viewBox="0 0 48 48">
      <path
        d="M24 6 C 35 6, 43 14, 43 25 C 43 36, 35 44, 24 44 C 13 44, 5 36, 5 25 C 5 14, 13 6, 24 6 Z"
        fill="var(--zine-yellow)"
        stroke="currentColor"
        strokeWidth={3}
      />
      <path
        d="M24 6 C 20 1, 28 0, 27 4 C 26 7, 23 6, 24 3"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={2.5}
      />
      <path
        d="M15 23 C 16 20, 19 20, 20 23 M 28 23 C 29 20, 32 20, 33 23 M 16 31 C 20 37, 28 37, 32 31"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={3}
      />
      <circle cx="12" cy="30" fill="var(--zine-pink)" r="3" />
      <circle cx="36" cy="30" fill="var(--zine-pink)" r="3" />
    </svg>
  );
}

/** A short felt-tip arrow pointing right, for links and buttons. */
export function ZineArrowRight(props: DoodleProps) {
  return (
    <svg aria-hidden="true" className={props.className} fill="none" viewBox="0 0 40 24">
      <path
        d="M3 13 C 12 10, 22 11, 35 12 M 35 12 L 25 4 M 35 12 L 26 21"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={4}
      />
    </svg>
  );
}
