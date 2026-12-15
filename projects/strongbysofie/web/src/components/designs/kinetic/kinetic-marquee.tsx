/** How many copies of the line list run side by side; the track slides by one copy per loop. */
const COPIES = [0, 1, 2] as const;

type KineticMarqueeProps = {
  /** Names the list for screen readers, which only ever get the first copy. */
  readonly label: string;
  readonly lines: ReadonlyArray<string>;
};

/**
 * One coral ribbon of her reel captions, the only thing on the page that
 * moves by itself. With reduced motion it stops and wraps into a centred list.
 */
export function KineticMarquee(props: KineticMarqueeProps) {
  return (
    <div className="kt-marquee">
      <div className="kt-marquee__track">
        {COPIES.map((copy) => (
          <ul
            aria-hidden={copy === 0 ? undefined : true}
            aria-label={copy === 0 ? props.label : undefined}
            className="kt-marquee__list"
            key={copy}
          >
            {props.lines.map((line) => (
              <li className="kt-marquee__item" key={line}>
                {line}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
