import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { FightCard } from "@/components/designs/poster/fight-card";
import { PosterHeader } from "@/components/designs/poster/poster-header";
import { PosterHero } from "@/components/designs/poster/poster-hero";
import { PrintInks } from "@/components/designs/poster/poster-ui";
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
 * "The fight bill, daylight edition": the whole one-pager as a Thai stadium
 * fight poster printed on warm paper for a family matinee. Courses are
 * tickets, pillars are rounds, the babies are the special guests and Sofie is
 * in the red corner.
 *
 * @internal Exported for tests; the `/designs/poster` route renders it.
 */
export function PosterView(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <div className="poster min-h-dvh overflow-x-clip">
      <PrintInks />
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
