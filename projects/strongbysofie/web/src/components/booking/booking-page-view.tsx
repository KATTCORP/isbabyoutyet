import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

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
import type { OnBook } from "@/lib/bookings";
import { localized } from "@/lib/course-format";
import { isBookable, isCancelled } from "@/lib/course-spots";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The home page's questions section. */
const FAQ_HASH = "faq";

/** What a course that is full, over or cancelled shows instead of the form: how to reach Sofie. */
function NotBookable(props: { course: PublicCourse; locale: Locale }) {
  // Why it can't be booked, as a heading and a line.
  const cancelled = isCancelled(props.course);
  const isOver = props.course.status === "closed";
  const subject = encodeURIComponent(localized(props.course.title, props.locale));
  return (
    <section className={SECTION_RULE} data-not-bookable="">
      <h2 className={`${HEADING} text-[2rem]`}>
        {cancelled
          ? m.book_cancelled_title()
          : isOver
            ? m.book_closed_title()
            : m.book_full_title()}
      </h2>
      <p className="mt-3">
        {cancelled ? m.book_cancelled_body() : isOver ? m.book_closed_body() : m.book_full_body()}
      </p>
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
  locale: Locale;
  onBook: OnBook;
  /** Offer the form's "fill in test data" button: local dev and previews only. */
  testData: boolean;
}) {
  const course = props.course;
  return (
    <BookingShell>
      <CourseBrief course={course} locale={props.locale} />
      <div className="mt-3 flex flex-wrap items-start gap-x-6">
        <Link className={QUIET_LINK} hash={FAQ_HASH} to="/">
          {m.book_faq_link()}
        </Link>
      </div>
      <div className="mt-8 grid gap-8">
        {isBookable(course) && course.kind === "mammatraning" ? <MammaInfo /> : null}
        {isBookable(course) ? (
          <BookingFormView
            course={course}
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
