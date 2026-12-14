import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import {
  AboutRound,
  FaqRound,
  FinalBell,
  KineticFooter,
} from "@/components/designs/kinetic/kinetic-closing";
import { KineticHeader } from "@/components/designs/kinetic/kinetic-header";
import { TOP_ID } from "@/components/designs/kinetic/kinetic-links";
import { KineticHero } from "@/components/designs/kinetic/kinetic-hero";
import { KineticMarquee } from "@/components/designs/kinetic/kinetic-marquee";
import {
  CoursesRound,
  TrainingRound,
  VenueRound,
} from "@/components/designs/kinetic/kinetic-rounds";
import { courseStatusLabel, localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type KineticViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * "Round Timer": the one-pager as a muay thai round. Reel-caption tickers,
 * sections framed as rounds with a scroll-driven 3:00 clock, outline type
 * that fills as it scrolls in, and CTAs that punch. All motion is CSS and
 * switches off under `prefers-reduced-motion`.
 *
 * @internal
 */
export function KineticView(props: KineticViewProps) {
  const nextCourse = props.courses.find((course) => course.status === "open") ?? null;
  const pepLines = [
    m.design_kinetic_ticker_1(),
    m.design_kinetic_ticker_2(),
    m.design_kinetic_ticker_3(),
    m.design_kinetic_ticker_4(),
    m.design_kinetic_ticker_5(),
    m.design_kinetic_ticker_6(),
  ];
  const courseLines = props.courses.map((course) =>
    m.design_kinetic_ticker_course({
      status: courseStatusLabel(course.status),
      title: localized(course.title, props.locale),
    }),
  );

  return (
    <div className="kt" id={TOP_ID}>
      <KineticHeader />
      <main>
        <KineticHero locale={props.locale} nextCourse={nextCourse} />
        <KineticMarquee
          label={m.design_kinetic_ticker_label()}
          lines={pepLines}
          reverse={false}
          tone="blush"
        />
        <TrainingRound />
        {courseLines.length === 0 ? null : (
          <KineticMarquee
            label={m.design_kinetic_courses_ticker_label()}
            lines={courseLines}
            reverse
            tone="gold"
          />
        )}
        <CoursesRound courses={props.courses} locale={props.locale} />
        <VenueRound />
        <AboutRound />
        <FaqRound />
        <FinalBell />
      </main>
      <KineticFooter />
    </div>
  );
}
