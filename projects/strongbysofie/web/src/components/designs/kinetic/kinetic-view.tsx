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
  BabiesRound,
  CoursesRound,
  TrainingRound,
  VenueRound,
} from "@/components/designs/kinetic/kinetic-rounds";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type KineticViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * "Din timme" (your hour): the one-pager as the hour that is hers. The hero
 * photo sits in a kitchen timer, the sections are rounds on coloured mats
 * with a pill that counts 3:00 down as you scroll, and the page ends on the
 * bell. One caption ticker moves by itself; everything else moves only with
 * the scroll, in CSS, and stands still under `prefers-reduced-motion`.
 *
 * @internal
 */
export function KineticView(props: KineticViewProps) {
  // Courses she can book come first; full ones stay, further down.
  const courses = [
    ...props.courses.filter((course) => course.status === "open"),
    ...props.courses.filter((course) => course.status !== "open"),
  ];
  const nextCourse = courses.find((course) => course.status === "open") ?? null;
  const captions = [
    m.tagline_show_them(),
    m.design_kinetic_ticker_2(),
    m.design_kinetic_ticker_3(),
    m.design_kinetic_ticker_5(),
    m.design_kinetic_ticker_4(),
    m.design_kinetic_ticker_6(),
  ];

  return (
    <div className="kt" id={TOP_ID}>
      <KineticHeader />
      <main>
        <KineticHero locale={props.locale} nextCourse={nextCourse} />
        <KineticMarquee label={m.design_kinetic_ticker_label()} lines={captions} />
        <TrainingRound />
        <BabiesRound />
        <CoursesRound courses={courses} locale={props.locale} />
        <VenueRound />
        <AboutRound />
        <FaqRound />
        <FinalBell />
      </main>
      <KineticFooter />
    </div>
  );
}
