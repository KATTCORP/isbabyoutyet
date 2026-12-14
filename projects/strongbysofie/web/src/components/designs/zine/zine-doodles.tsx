/**
 * Hand-drawn marker doodles. All decorative: `aria-hidden`, stroked in
 * `currentColor`, and drawn on (`.zine-draw`) when motion is welcome.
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

/** A curly arrow pointing down and to the right. */
export function ZineArrow(props: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      className={`zine-draw ${props.className}`}
      fill="none"
      viewBox="0 0 120 100"
    >
      <path
        d="M8 10 C 30 60, 60 20, 70 48 C 78 70, 62 82, 50 70 C 40 58, 70 50, 104 84 M 104 84 L 82 82 M 104 84 L 102 62"
        pathLength={1}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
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
