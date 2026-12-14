type IconProps = {
  readonly className: string;
};

/** The round bell. Decorative: every place it appears already says what it means in text. */
export function BellIcon(props: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      focusable="false"
      viewBox="0 0 24 24"
    >
      <path
        d="M12 2.25a1.5 1.5 0 0 1 1.5 1.5v.62a6.5 6.5 0 0 1 5 6.33v3.9l1.9 2.85a.75.75 0 0 1-.62 1.17H4.22a.75.75 0 0 1-.62-1.17l1.9-2.85v-3.9a6.5 6.5 0 0 1 5-6.33v-.62a1.5 1.5 0 0 1 1.5-1.5Z"
        fill="currentColor"
      />
      <path
        d="M9.5 19.75a2.5 2.5 0 0 0 5 0"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <path
        d="M3.5 6.5 2 5M20.5 6.5 22 5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.75"
      />
    </svg>
  );
}
