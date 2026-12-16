type LogoProps = {
  className: string;
};

/**
 * The mark: a stopwatch half swept in tartan red, its hand in lime. The body
 * and face follow the colour scheme; `public/favicon.svg` draws the same
 * mark in fixed colours.
 */
export function Logo(props: LogoProps) {
  return (
    <svg aria-hidden className={props.className} viewBox="0 0 32 32">
      <rect fill="var(--watch-body)" height="4" rx="1.2" width="7" x="12.5" y="1" />
      <rect fill="var(--watch-body)" height="3" width="3" x="14.5" y="4" />
      <circle cx="16" cy="18.5" fill="var(--watch-body)" r="13" />
      <circle cx="16" cy="18.5" fill="var(--watch-face)" r="10.2" />
      <path d="M16 18.5V8.3a10.2 10.2 0 0 1 0 20.4z" fill="var(--track)" />
      <path d="M16 18.5V10" stroke="var(--lime)" strokeLinecap="round" strokeWidth="2.6" />
      <circle cx="16" cy="18.5" fill="var(--watch-body)" r="2.4" />
    </svg>
  );
}
