import type { BrandKey } from "@/lib/brands";

/**
 * Each brand's logo mark, drawn inline so it scales with the wordmark and
 * needs no request. `public/favicon.svg` and `public/brands/*.svg` are the
 * same drawings as favicons. Decorative: the wordmark beside it names the
 * brand.
 */
type MarkProps = { className: string };

function PlumMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#6B2C5A" height="32" rx="8" width="32" />
      <path d="M7.5 24V8h3.4l5.1 7.6L21.1 8h3.4v16h-3.4V13.9L16 21.4l-5.1-7.5V24z" fill="#FBF3EC" />
    </svg>
  );
}

/** A butter-yellow class card, two holes punched, and the red stamp. */
export function PunchMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#141A3D" height="22" rx="4" transform="rotate(-8 16 16)" width="26" x="4" y="7" />
      <rect fill="#FFD54A" height="22" rx="4" transform="rotate(-8 16 16)" width="26" x="2" y="5" />
      <g fill="#2747D6" transform="rotate(-8 16 16)">
        <circle cx="8.5" cy="11.5" r="2.4" />
        <circle cx="15" cy="11.5" r="2.4" />
      </g>
      <circle cx="21.5" cy="21" fill="none" r="6.2" stroke="#E8402A" strokeWidth="2.4" />
      <path
        d="m18.6 21.2 2 2 4-4.4"
        fill="none"
        stroke="#E8402A"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
      />
    </svg>
  );
}

/** A green slate in a wooden frame, an M in chalk, a yellow underline. */
export function ChalkMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#B87A42" height="32" rx="5" width="32" />
      <rect fill="#22463A" height="24" rx="2" width="24" x="4" y="4" />
      <path
        d="M9.2 20.6 10.1 10.4l5.8 7.2 5.6-7.5 1.2 10.3"
        fill="none"
        stroke="#F6F3EA"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
      />
      <path
        d="M8.6 24.2c4.6-.9 9.8-.8 14.8-.2"
        fill="none"
        stroke="#FFE68A"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

/** A stopwatch with its first half-minute swept in tartan red. */
export function LapMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="var(--lap-body, #15120F)" height="4" rx="1.2" width="7" x="12.5" y="1" />
      <rect fill="var(--lap-body, #15120F)" height="3" width="3" x="14.5" y="4" />
      <circle cx="16" cy="18.5" fill="var(--lap-body, #15120F)" r="13" />
      <circle cx="16" cy="18.5" fill="var(--lap-face, #FFF4E8)" r="10.2" />
      <path d="M16 18.5V8.3a10.2 10.2 0 0 1 0 20.4z" fill="#D8452B" />
      <path d="M16 18.5V10" stroke="#D6F24B" strokeLinecap="round" strokeWidth="2.6" />
      <circle cx="16" cy="18.5" fill="var(--lap-body, #15120F)" r="2.4" />
    </svg>
  );
}

/** Saffron, clay and sage warp threads woven through cotton weft. */
export function WeaveMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#1E2357" height="32" rx="9" width="32" />
      <g>
        <rect fill="#E9A23B" height="22" rx="1.5" width="5" x="7" y="5" />
        <rect fill="#C24E36" height="22" rx="1.5" width="5" x="13.5" y="5" />
        <rect fill="#8FAE93" height="22" rx="1.5" width="5" x="20" y="5" />
      </g>
      <g fill="#FFFAF2">
        <rect height="4.4" rx="1.5" width="6" x="5" y="8" />
        <rect height="4.4" rx="1.5" width="6" x="18" y="8" />
        <rect height="4.4" rx="1.5" width="6.5" x="11.5" y="13.8" />
        <rect height="4.4" rx="1.5" width="6" x="5" y="19.6" />
        <rect height="4.4" rx="1.5" width="6" x="18" y="19.6" />
        <rect height="4.4" rx="1.5" width="4" x="24.5" y="13.8" />
      </g>
    </svg>
  );
}

/** A tear-off calendar page: red header, two rings, an ink M. */
export function TodayMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#A9E5CB" height="25" rx="4" width="26" x="4.5" y="6.5" />
      <rect
        fill="#FFFDF6"
        height="26"
        rx="4"
        stroke="#1B1A2B"
        strokeWidth="2"
        width="26"
        x="2"
        y="4"
      />
      <path
        d="M2 8a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v3H2z"
        fill="#E5372A"
        stroke="#1B1A2B"
        strokeWidth="2"
      />
      <rect fill="#1B1A2B" height="6" rx="1.3" width="2.6" x="8" y="1" />
      <rect fill="#1B1A2B" height="6" rx="1.3" width="2.6" x="19.4" y="1" />
      <path
        d="M8.5 25.5V15.2h2.6l3.9 5.4 3.9-5.4h2.6v10.3h-2.7v-6l-3.8 5.1-3.8-5.1v6z"
        fill="#1B1A2B"
      />
    </svg>
  );
}

export const brandMarks = {
  chalk: ChalkMark,
  lap: LapMark,
  plum: PlumMark,
  punch: PunchMark,
  today: TodayMark,
  weave: WeaveMark,
} as const satisfies Record<BrandKey, (props: MarkProps) => React.JSX.Element>;
