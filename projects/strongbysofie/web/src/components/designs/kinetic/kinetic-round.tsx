import type { ReactNode } from "react";

import { BellIcon } from "@/components/designs/kinetic/kinetic-icons";
import type { RoundId } from "@/components/designs/kinetic/kinetic-links";
import { m } from "@/paraglide/messages";

type RoundTone = "blush" | "gold" | "acid";

type KineticRoundProps = {
  readonly children: ReactNode;
  readonly id: RoundId;
  readonly number: number;
  readonly title: string;
  readonly tone: RoundTone;
};

/**
 * One section of the page, framed as a round: a sticky strip with a 3:00
 * clock that counts down as you scroll through it (CSS scroll timeline,
 * static where unsupported), then a giant outlined title that fills in.
 */
export function KineticRound(props: KineticRoundProps) {
  const headingId = `${props.id}-rubrik`;
  const roundLabel = m.design_kinetic_round({ number: props.number });
  return (
    <section aria-labelledby={headingId} className="kt-round" data-tone={props.tone} id={props.id}>
      <div aria-hidden="true" className="kt-round__strip">
        <span className="kt-round__strip-label">{roundLabel}</span>
        <span className="kt-round__strip-title">{props.title}</span>
        <span className="kt-timer" />
        <BellIcon className="kt-round__bell" />
      </div>
      <div className="kt-round__body">
        <h2 className="kt-round__heading" id={headingId}>
          <span className="kt-round__kicker">{roundLabel}</span>
          <span className="kt-stroke">{props.title}</span>
        </h2>
        {props.children}
      </div>
    </section>
  );
}
