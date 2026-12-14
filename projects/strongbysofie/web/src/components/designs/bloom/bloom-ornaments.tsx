import type { SVGProps } from "react";

/**
 * Fine-line, hand-drawn-feeling ornaments for the "Soft Strength" design.
 * All decorative: `aria-hidden`, coloured with `currentColor`.
 */

type OrnamentProps = {
  readonly className: string;
};

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const satisfies SVGProps<SVGElement>;

/** A tall sprig with alternating leaves. */
export function BloomSprig(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 60 160">
      <g {...line} strokeWidth={1.4}>
        <path d="M30 158 C 31 120, 27 80, 32 4" />
        <path d="M30 128 C 18 124, 9 112, 8 98 C 20 100, 28 110, 30 128 Z" />
        <path d="M31 104 C 43 100, 52 88, 53 74 C 41 76, 33 86, 31 104 Z" />
        <path d="M30 78 C 19 74, 12 63, 12 51 C 23 54, 29 63, 30 78 Z" />
        <path d="M31 56 C 41 52, 47 42, 47 31 C 37 34, 32 43, 31 56 Z" />
        <path d="M31 32 C 24 28, 21 20, 22 12 C 29 15, 32 22, 31 32 Z" />
      </g>
    </svg>
  );
}

/** A small flower head: five soft petals around a dot. */
export function BloomFlower(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 48 48">
      <g {...line} strokeWidth={1.4}>
        {[0, 72, 144, 216, 288].map((angle) => (
          <path
            d="M24 22 C 18 16, 18 6, 24 3 C 30 6, 30 16, 24 22 Z"
            key={angle}
            transform={`rotate(${angle} 24 24)`}
          />
        ))}
      </g>
      <circle cx="24" cy="24" fill="currentColor" r="2.6" />
    </svg>
  );
}

export function BloomHeart(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 32 32">
      <path
        {...line}
        d="M16 27 C 7 21, 3 15.5, 4 10.5 C 5 6, 10 4.5, 13 7 C 14.5 8.2, 15.4 9.6, 16 11 C 16.6 9.6, 17.6 8.1, 19.2 7 C 22.4 4.8, 27.2 6.4, 28 10.8 C 29 15.8, 24.6 21.2, 16 27 Z"
        strokeWidth={1.8}
      />
    </svg>
  );
}

/** A boxing glove in one soft line. */
export function BloomGlove(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 40 40">
      <g {...line} strokeWidth={1.8}>
        <path d="M11 24 C 8 20, 8 12, 12 8 C 16 4, 26 4, 30 9 C 33 13, 33 20, 29 24" />
        <path d="M11 24 L 12 33 C 12 35, 13.5 36, 15.5 36 L 25 36 C 27 36, 28.5 35, 28.5 33 L 29 24 Z" />
        <path d="M11 17 C 13 15, 17 15, 19 18 C 20 20, 19 23, 16 24" />
        <path d="M13 30 L 28 30" />
      </g>
    </svg>
  );
}

/** A baby's footprint pair, very simplified. */
export function BloomFeet(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 40 40">
      <g {...line} strokeWidth={1.6}>
        <path d="M10 34 C 6 33, 5 27, 6 22 C 7 17, 13 16, 14 21 C 15 26, 14 34, 10 34 Z" />
        <path d="M27 28 C 23 27, 22 21, 23 16 C 24 11, 30 10, 31 15 C 32 20, 31 28, 27 28 Z" />
      </g>
      <g fill="currentColor">
        <circle cx="7" cy="13" r="1.3" />
        <circle cx="10.5" cy="11.6" r="1.3" />
        <circle cx="14" cy="13" r="1.3" />
        <circle cx="24" cy="7" r="1.3" />
        <circle cx="27.5" cy="5.6" r="1.3" />
        <circle cx="31" cy="7" r="1.3" />
      </g>
    </svg>
  );
}

/** A crescent and a star: rest, recovery, your own pace. */
export function BloomMoon(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 40 40">
      <g {...line} strokeWidth={1.8}>
        <path d="M24 6 C 15 7, 9 14, 9 22 C 9 30, 16 36, 24 35 C 30 34, 34 30, 35 26 C 30 29, 22 28, 18 22 C 14 16, 17 9, 24 6 Z" />
        <path d="M29 9 L 29 15 M 26 12 L 32 12" />
      </g>
    </svg>
  );
}

export function BloomPin(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <g {...line} strokeWidth={1.8}>
        <path d="M12 21 C 7 15.5, 5 12, 5 9 C 5 5, 8.2 2.5, 12 2.5 C 15.8 2.5, 19 5, 19 9 C 19 12, 17 15.5, 12 21 Z" />
        <circle cx="12" cy="9" r="2.4" />
      </g>
    </svg>
  );
}

export function BloomCalendar(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <g {...line} strokeWidth={1.8}>
        <rect height="16" rx="3.5" width="17" x="3.5" y="5" />
        <path d="M3.5 10 L 20.5 10 M 8 3 L 8 7 M 16 3 L 16 7 M 12 13 L 12 18 M 9.5 15.5 L 14.5 15.5" />
      </g>
    </svg>
  );
}

export function BloomArrow(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <path
        {...line}
        d="M5 12 C 10 11.6, 14 12.2, 19 12 M 14 7 L 19 12 L 14 17"
        strokeWidth={1.8}
      />
    </svg>
  );
}

export function BloomExternal(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <path {...line} d="M8 16 L 17 7 M 10 7 L 17 7 L 17 14" strokeWidth={1.8} />
    </svg>
  );
}

export function BloomPlus(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <path {...line} d="M12 5 L 12 19 M 5 12 L 19 12" strokeWidth={1.8} />
    </svg>
  );
}

/** A little leaf, used as a list bullet. */
export function BloomLeaf(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <g {...line} strokeWidth={1.6}>
        <path d="M4 20 C 4 11, 10 4, 20 4 C 20 14, 13 20, 4 20 Z" />
        <path d="M4 20 C 9 15, 12 12, 16 8" />
      </g>
    </svg>
  );
}

type WaveProps = {
  /** Fill colour of the band the wave leads into. */
  readonly fill: string;
  /** `down` curves into the next band; `up` rises out of the last one. */
  readonly flip: boolean;
};

/** A gentle double wave between two bands. */
export function BloomWave(props: WaveProps) {
  return (
    <svg
      aria-hidden="true"
      className={props.flip ? "bloom-wave rotate-180" : "bloom-wave"}
      preserveAspectRatio="none"
      viewBox="0 0 1440 80"
    >
      <path
        d="M0 46 C 180 10, 360 8, 540 34 C 720 60, 900 74, 1080 52 C 1230 34, 1340 24, 1440 30 L 1440 80 L 0 80 Z"
        fill={props.fill}
      />
    </svg>
  );
}
