/**
 * The drawn parts of the motifs: a chalked underline, lino-cut sprigs, a
 * printer's seal. Decorative and `aria-hidden`, stroked or filled in
 * `currentColor`, animated by `studio-site.css` only when motion is welcome.
 * `MotifArt` is a motif's hero art in miniature, for the manage app's
 * theme picker and previews.
 */
import { useId } from "react";
import type { ReactNode } from "react";

import type { MotifKey } from "@/lib/studio-theme";

/** A chalk swoosh under a heading, stretched to its box; it draws itself in. */
export function ChalkLine(props: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      preserveAspectRatio="none"
      viewBox="0 0 300 24"
    >
      <path
        d="M4 15 C 70 7, 150 5, 296 10 M 22 20 C 100 14, 190 13, 282 17"
        pathLength={1}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={4.5}
      />
    </svg>
  );
}

/** One lino-cut stem: alternate leaves up a gently bent stalk. */
function Sprig(props: { scale: number; tilt: number; x: number }) {
  return (
    <g
      transform={`translate(${props.x} 200) rotate(${props.tilt}) scale(${props.scale}) translate(-30 -200)`}
    >
      <g className="site-sprig" style={{ animationDelay: `${props.tilt * -0.4}s` }}>
        <path
          d="M30 200 C 32 150, 26 100, 31 20"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth={4}
        />
        <path d="M30 60 C 12 58, 4 44, 6 34 C 20 34, 29 44, 30 60 Z" fill="currentColor" />
        <path d="M31 46 C 48 44, 56 30, 54 20 C 40 20, 32 30, 31 46 Z" fill="currentColor" />
        <path d="M29 98 C 8 96, -2 80, 1 68 C 18 68, 28 80, 29 98 Z" fill="currentColor" />
        <path d="M30 84 C 50 82, 60 66, 58 54 C 42 54, 31 66, 30 84 Z" fill="currentColor" />
        <path d="M29 138 C 9 136, 0 120, 3 108 C 19 108, 28 120, 29 138 Z" fill="currentColor" />
        <path d="M30 124 C 50 122, 59 106, 57 94 C 41 94, 31 106, 30 124 Z" fill="currentColor" />
        <ellipse cx={31} cy={16} fill="currentColor" rx={7} ry={10} />
      </g>
    </g>
  );
}

/** Three sprigs, cut in lino and stamped in the accent. */
export function Sprigs(props: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      preserveAspectRatio="xMidYMax meet"
      viewBox="0 0 200 200"
    >
      <Sprig scale={0.74} tilt={-9} x={62} />
      <Sprig scale={1} tilt={1} x={102} />
      <Sprig scale={0.64} tilt={11} x={142} />
    </svg>
  );
}

/** A round printer's seal with its words set around the rim. */
export function Seal(props: { className: string; text: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" className={props.className} viewBox="0 0 120 120">
      <defs>
        <path d="M60 60 m -44 0 a 44 44 0 1 1 88 0 a 44 44 0 1 1 -88 0" id={id} />
      </defs>
      <circle cx={60} cy={60} fill="none" r={56} stroke="currentColor" strokeWidth={3} />
      <circle cx={60} cy={60} fill="none" r={33} stroke="currentColor" strokeWidth={1.5} />
      <text
        fill="currentColor"
        fontFamily="var(--site-label-font)"
        fontSize={11}
        fontWeight={700}
        letterSpacing={2.4}
      >
        <textPath href={`#${id}`}>{`${props.text} · ${props.text} · `}</textPath>
      </text>
      <g transform="translate(60 60) scale(0.24) translate(-30 -110)">
        <path
          d="M30 200 C 32 150, 26 100, 31 20"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth={8}
        />
        <path d="M30 60 C 12 58, 4 44, 6 34 C 20 34, 29 44, 30 60 Z" fill="currentColor" />
        <path d="M31 46 C 48 44, 56 30, 54 20 C 40 20, 32 30, 31 46 Z" fill="currentColor" />
        <path d="M29 98 C 8 96, -2 80, 1 68 C 18 68, 28 80, 29 98 Z" fill="currentColor" />
        <path d="M30 84 C 50 82, 60 66, 58 54 C 42 54, 31 66, 30 84 Z" fill="currentColor" />
      </g>
    </svg>
  );
}

/** A motif's hero art, small: drawn behind a miniature's hero band. */
export function MotifArt(props: { motif: MotifKey }) {
  const art = {
    chalk: <ChalkLine className="site-chalk-line" />,
    fightbill: (
      <>
        <span className="site-halftone" />
        <span className="site-starburst" />
      </>
    ),
    lanes: (
      <>
        <span className="site-rope top-2" />
      </>
    ),
    linocut: <Sprigs className="site-stamp-ink" />,
    marquee: <span className="site-bulbs" />,
    riso: <span className="site-halftone-blob" />,
    sunrise: (
      <>
        <span className="site-sun" />
        <span className="site-mat" />
      </>
    ),
  } satisfies Record<MotifKey, ReactNode>;
  return (
    <span aria-hidden="true" className="site-mini-art">
      {art[props.motif]}
    </span>
  );
}
