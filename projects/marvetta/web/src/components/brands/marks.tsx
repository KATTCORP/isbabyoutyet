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

/** A ring with one slot taken: a calm dial, a booked time. */
export function StudioMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <circle cx="14.5" cy="17.5" fill="none" r="10" stroke="currentColor" strokeWidth="2.6" />
      <circle
        cx="23.5"
        cy="8.5"
        fill="#7C8C6E"
        r="5.5"
        stroke="var(--background)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

/** A slanted block M in volt on black: a fighter mid-step. */
export function RingsideMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#0A0A0A" height="32" width="32" />
      <path
        d="M6.4 25.5 9.6 6.5h4.6l2.3 8.4 5.1-8.4h4.6l-3.2 19h-4.3l1.9-11.1-5 8.1h-2.2l-2-8.1-1.9 11.1z"
        fill="#D7FF3C"
      />
      <rect fill="#D7FF3C" height="1.6" width="7" x="21" y="27.6" />
    </svg>
  );
}

/** A terracotta seal with a serif M, like a printer's mark. */
export function AtelierMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <circle cx="16" cy="16" fill="#B2492A" r="15.5" />
      <circle cx="16" cy="16" fill="none" r="12.6" stroke="#FBF6EF" strokeWidth="0.7" />
      <g fill="none" stroke="#FBF6EF" strokeLinecap="square">
        <path d="M11.2 11.2v10.3M20.8 11.2v10.3" strokeWidth="1.9" />
        <path d="M11.2 11.2 16 20.2l4.8-9" strokeWidth="1.2" />
        <path d="M9.6 21.6h3.2M19.2 21.6h3.2M9.8 11h1.4M20.8 11h1.4" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

/** Four petals round a centre: a little community in flower. */
export function BloomMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <circle cx="10.5" cy="10.5" fill="#FF5A3C" r="7" />
      <circle cx="21.5" cy="10.5" fill="#C9B6FF" r="7" />
      <circle cx="10.5" cy="21.5" fill="#C9B6FF" r="7" />
      <circle cx="21.5" cy="21.5" fill="#FFC93C" r="7" />
      <circle cx="16" cy="16" fill="#2B1638" r="4.2" />
    </svg>
  );
}

/** A block M from two bars and a short one, with a live signal in orange. */
export function SignalMark(props: MarkProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="#2B3BFF" height="32" width="32" />
      <path d="M6 7h5v18H6zM13.5 7h5v9h-5zM21 7h5v18h-5z" fill="#FFFFFF" />
      <rect fill="#FF4D1A" height="5" width="5" x="13.5" y="20" />
    </svg>
  );
}

export const brandMarks = {
  atelier: AtelierMark,
  bloom: BloomMark,
  plum: PlumMark,
  ringside: RingsideMark,
  signal: SignalMark,
  studio: StudioMark,
} as const satisfies Record<BrandKey, (props: MarkProps) => React.JSX.Element>;
