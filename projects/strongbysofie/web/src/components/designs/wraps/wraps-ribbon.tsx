/**
 * The hand wrap itself: one cotton ribbon in pieces that meet. It starts at
 * its thumb loop by the hero photo, runs down a margin (`WrapRun`), sweeps
 * across the page between sections (`WrapCross`) and ends at its velcro tab
 * in the footer (`WrapEnd`). Every piece is decoration and hidden from
 * assistive tech.
 */

export type WrapSide = "left" | "right";

type WrapStrokeProps = {
  readonly className: string;
  readonly d: string;
  /** The box the path is drawn in; it stretches to fill its element. */
  readonly viewBox: string;
};

/** A path drawn as a stitched cotton band (see `.wraps-stroke`). */
function WrapStroke(props: WrapStrokeProps) {
  return (
    <svg
      aria-hidden="true"
      className={`wraps-stroke ${props.className}`}
      preserveAspectRatio="none"
      viewBox={props.viewBox}
    >
      <path className="wraps-stroke__base" d={props.d} />
      <path className="wraps-stroke__hem" d={props.d} />
      <path className="wraps-stroke__fill" d={props.d} />
      <path className="wraps-stroke__stripe" d={props.d} />
    </svg>
  );
}

const UNIT_BOX = "0 0 100 100";

/** Sways once each way and ends straight where it began, so runs join end to end. */
const RUN_PATH = "M50,-1 L50,4 C50,20 94,19 94,35 C94,52 6,50 6,67 C6,83 50,81 50,96 L50,101";

type WrapRunProps = {
  /** Stops short of the section's bottom, where a `WrapCross` takes over. */
  readonly hasCross: boolean;
  readonly side: WrapSide;
};

/** The ribbon running down one margin for the height of its section. */
export function WrapRun(props: WrapRunProps) {
  return (
    <div
      className={`wraps-run wraps-run--${props.side} ${props.hasCross ? "wraps-run--to-cross" : ""}`}
    >
      <WrapStroke className="" d={RUN_PATH} viewBox={UNIT_BOX} />
    </div>
  );
}

const crossPaths = {
  left: "M0,0 C0,62 100,38 100,100",
  right: "M100,0 C100,62 0,38 0,100",
} as const satisfies Record<WrapSide, string>;

type WrapCrossProps = {
  /** The margin the ribbon comes down; it leaves along the other one. */
  readonly from: WrapSide;
};

/** The ribbon sweeping across the page, from one margin to the other. */
export function WrapCross(props: WrapCrossProps) {
  return (
    <div className={`wraps-cross wraps-cross--to-${props.from === "left" ? "right" : "left"}`}>
      <WrapStroke className="" d={crossPaths[props.from]} viewBox={UNIT_BOX} />
    </div>
  );
}

/** The last stretch: in from the left margin, ending flat at the velcro tab. */
export function WrapEnd() {
  return (
    <div className="wraps-end">
      <WrapStroke className="" d="M0,-1 C0,70 40,100 100,100" viewBox={UNIT_BOX} />
      <span aria-hidden="true" className="wraps-velcro" />
    </div>
  );
}

/**
 * The hero photo's box is x 25–125, y 20–120 of this one. Beside the
 * headline the wrap comes from its thumb loop top right, goes behind the
 * photo and curls round the left edge…
 */
const HERO_BOX = "0 0 150 200";
const HERO_BEHIND = "M106,10 C98,11 93,16 90,25 C78,50 52,60 27,64 C15,66 13,82 23,86";
/** …then comes over the front of the bottom-left corner and hangs down. */
const HERO_FRONT = "M23,86 C36,90 50,104 50,122 C50,142 32,150 32,172 L32,202";

/** On a phone or tablet it comes in from off the right edge instead… */
const HERO_BEHIND_PHONE = "M320,14 C200,14 106,10 95,24 C80,50 52,60 27,64 C15,66 13,82 23,86";
/** …and after the corner slips under the courses to book and down the left edge. */
const HERO_FRONT_PHONE = "M23,86 C36,90 50,104 50,120 C50,140 16,132 16,152 L16,460";

/** Goes under the photo. */
export function HeroWrapBehind() {
  return (
    <div className="wraps-hero-wrap z-0">
      <span aria-hidden="true" className="wraps-loop top-[5%] left-[70.7%] max-lg:hidden" />
      <WrapStroke className="max-lg:hidden" d={HERO_BEHIND} viewBox={HERO_BOX} />
      <WrapStroke className="lg:hidden" d={HERO_BEHIND_PHONE} viewBox={HERO_BOX} />
    </div>
  );
}

/** Goes over the photo. */
export function HeroWrapFront() {
  return (
    <div className="wraps-hero-wrap z-20">
      <WrapStroke
        className="wraps-stroke--lifted max-lg:hidden"
        d={HERO_FRONT}
        viewBox={HERO_BOX}
      />
      <WrapStroke
        className="wraps-stroke--lifted lg:hidden"
        d={HERO_FRONT_PHONE}
        viewBox={HERO_BOX}
      />
    </div>
  );
}
