import type { SVGProps } from "react";

/**
 * The few drawn marks the "Soft Strength" design needs. All decorative:
 * `aria-hidden`, coloured with `currentColor`.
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

/** The design's one shape, small: an arch for the wordmark. */
export function BloomArchMark(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 20 28">
      <path d="M0 28 L 0 10 A 10 10 0 0 1 20 10 L 20 28 Z" fill="currentColor" />
    </svg>
  );
}

export function BloomArrow(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <path
        {...line}
        d="M4 12 C 9 11.6, 14 12.2, 20 12 M 14 6.5 L 20 12 L 14 17.5"
        strokeWidth={2.2}
      />
    </svg>
  );
}

export function BloomExternal(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <path {...line} d="M7.5 16.5 L 17 7 M 9.5 7 L 17 7 L 17 14.5" strokeWidth={2.2} />
    </svg>
  );
}

export function BloomPlus(props: OrnamentProps) {
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 24 24">
      <path {...line} d="M12 5 L 12 19 M 5 12 L 19 12" strokeWidth={2.2} />
    </svg>
  );
}
