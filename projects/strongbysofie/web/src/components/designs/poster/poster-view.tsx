import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { FightCard } from "@/components/designs/poster/fight-card";
import { PosterHeader } from "@/components/designs/poster/poster-header";
import { PosterHero } from "@/components/designs/poster/poster-hero";
import {
  BoxOffice,
  FightNightInfo,
  FinePrint,
  OneOnOne,
  PosterFooter,
  PressConference,
  RedCorner,
  SpecialGuests,
  TaglineBand,
  TrainingRounds,
} from "@/components/designs/poster/poster-sections";
import type { Locale } from "@/paraglide/runtime";

/**
 * "Fight Night Bill": the whole one-pager as a Thai stadium fight poster.
 * Courses are the fight card, pillars are rounds, Sofie is in the red corner.
 *
 * @internal Exported for tests; the `/designs/poster` route renders it.
 */
export function PosterView(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <div className="poster min-h-dvh overflow-x-clip">
      <PosterHeader />
      <main>
        <PosterHero courses={props.courses} locale={props.locale} />
        <TaglineBand />
        <FightCard courses={props.courses} locale={props.locale} />
        <TrainingRounds />
        <SpecialGuests />
        <FightNightInfo />
        <RedCorner />
        <OneOnOne />
        <PressConference />
        <FinePrint />
        <BoxOffice />
      </main>
      <PosterFooter />
    </div>
  );
}
