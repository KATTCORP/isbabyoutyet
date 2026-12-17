import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookingFormView } from "@/components/booking/booking-form";
import { BookingShell } from "@/components/booking/booking-shell";
import { CourseBrief } from "@/components/booking/course-brief";
import {
  ASIDE,
  BUTTON,
  HEADING,
  LINE_BUTTON,
  LineIcon,
  QUIET_LINK,
  SECTION_RULE,
} from "@/components/site-ui";
import type { StartBookingArgs } from "@/lib/bookings";
import { localized } from "@/lib/course-format";
import { isBookable } from "@/lib/course-spots";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The home page's questions section. */
const FAQ_HASH = "faq";

/** What a course that is full or over shows instead of the form: how to reach Sofie. */
function NotBookable(props: { course: PublicCourse; locale: Locale }) {
  const isOver = props.course.status === "closed";
  const subject = encodeURIComponent(localized(props.course.title, props.locale));
  return (
    <section className={SECTION_RULE} data-not-bookable="">
      <h2 className={`${HEADING} text-[2rem]`}>
        {isOver ? m.book_closed_title() : m.book_full_title()}
      </h2>
      <p className="mt-3">{isOver ? m.book_closed_body() : m.book_full_body()}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a className={BUTTON} href={`mailto:${CONTACT_EMAIL}?subject=${subject}`}>
          {m.book_contact_cta()}
          <LineIcon className="size-4" name="arrow" />
        </a>
        <a className={LINE_BUTTON} href={INSTAGRAM_URL}>
          {m.home_cta_instagram()}
        </a>
      </div>
    </section>
  );
}

/**
 * What Sofie's mammaträning form says before its questions, apart from what
 * the page already shows: when to be there for the first session, prams,
 * the babies' age and when to start after giving birth.
 */
const MAMMA_INFO = [
  m.book_info_first_session,
  m.book_info_pram,
  m.book_info_baby_age,
  m.book_info_start,
] as const satisfies ReadonlyArray<() => string>;

function MammaInfo() {
  return (
    <section aria-labelledby="book-info-title" className={ASIDE} data-book-info="">
      <h2 className="font-semibold" id="book-info-title">
        {m.book_info_title()}
      </h2>
      <ul className="mt-2 grid list-disc gap-1.5 pl-5">
        {MAMMA_INFO.map((line) => (
          <li key={line()}>{line()}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The `/book/$slug` page: the course in brief, then (for mammaträning) what
 * is good to know before booking and the booking form while it takes bookings, or a friendly way to reach Sofie once it is full or
 * over. A booking that is made moves on to its own page (`/booking/$token`),
 * which is `onBook`'s to do.
 *
 * @internal Exported for tests.
 */
export function BookingPageView(props: {
  course: PublicCourse;
  /** Arrived from a "Boka" with days to pick (`booking-days.ts`): the form focuses the first day. */
  focusDays: boolean;
  locale: Locale;
  /** Makes the booking and moves on to its page; rejects with what `bookings.start` threw. */
  onBook: (args: StartBookingArgs) => Promise<void>;
  /** Offer the form's "fill in test data" button: local dev and previews only. */
  testData: boolean;
}) {
  const course = props.course;
  return (
    <BookingShell>
      <CourseBrief course={course} locale={props.locale} />
      <div className="mt-3 flex flex-wrap items-start gap-x-6">
        <AddToCalendar
          booked={false}
          className={undefined}
          sessions={course.sessions}
          slug={course.slug}
        />
        <Link className={QUIET_LINK} hash={FAQ_HASH} to="/">
          {m.book_faq_link()}
        </Link>
      </div>
      <div className="mt-8 grid gap-8">
        {isBookable(course) && course.kind === "mammatraning" ? <MammaInfo /> : null}
        {isBookable(course) ? (
          <BookingFormView
            course={course}
            focusDays={props.focusDays}
            // A fresh form per course, so nothing carries over between them.
            key={course.id}
            locale={props.locale}
            onBook={props.onBook}
            testData={props.testData}
          />
        ) : (
          <NotBookable course={course} locale={props.locale} />
        )}
      </div>
    </BookingShell>
  );
}
