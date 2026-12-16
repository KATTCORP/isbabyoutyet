import type { ReactNode } from "react";

import { BellIcon } from "@/components/designs/kinetic/kinetic-icons";
import type { RoundId } from "@/components/designs/kinetic/kinetic-links";
import { m } from "@/paraglide/messages";

/** The colour of the mat a round lies on. */
type RoundTone = "cream" | "butter" | "coral" | "blush";

type KineticRoundProps = {
  readonly children: ReactNode;
  readonly id: RoundId;
  readonly number: number;
  readonly title: string;
  readonly tone: RoundTone;
};

/**
 * One part of her hour, as a round: a slim pill that sticks to the top with
 * a 3:00 timer that counts down as you scroll through (CSS scroll timeline,
 * static where unsupported), then a big caption title that fills in.
 */
export function KineticRound(props: KineticRoundProps) {
  const headingId = `${props.id}-rubrik`;
  const roundLabel = m.design_kinetic_round({ number: props.number });
  return (
    <section aria-labelledby={headingId} className="kt-round" data-tone={props.tone} id={props.id}>
      <div aria-hidden="true" className="kt-rail">
        <div className="kt-pill">
          <span className="kt-pill__dial" />
          <span className="kt-pill__label">{roundLabel}</span>
          <span className="kt-pill__title">{props.title}</span>
          <span className="kt-pill__time">
            <BellIcon className="kt-pill__bell" />
          </span>
        </div>
      </div>
      <div className="kt-round__body">
        <h2 className="kt-round__heading" id={headingId}>
          <span className="kt-round__kicker">{roundLabel}</span>{" "}
          <span className="kt-round__title">{props.title}</span>
        </h2>
        {props.children}
      </div>
    </section>
  );
}
