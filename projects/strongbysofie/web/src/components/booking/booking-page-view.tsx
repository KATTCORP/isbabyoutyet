import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { BookingFormView } from "@/components/booking/booking-form";
import { BookingShell } from "@/components/booking/booking-shell";
import { CourseBrief } from "@/components/booking/course-brief";
import { NoirIcon } from "@/components/designs/noir/noir-ui";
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
    <section className="noir-book__section" data-not-bookable="">
      <h2 className="noir-head text-[2rem]">
        {isOver ? m.book_closed_title() : m.book_full_title()}
      </h2>
      <p className="mt-3">{isOver ? m.book_closed_body() : m.book_full_body()}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a className="noir-button" href={`mailto:${CONTACT_EMAIL}?subject=${subject}`}>
          {m.book_contact_cta()}
          <NoirIcon className="size-4" name="arrow" />
        </a>
        <a className="noir-button noir-button--line" href={INSTAGRAM_URL}>
          {m.home_cta_instagram()}
        </a>
      </div>
    </section>
  );
}

/**
 * The `/book/$slug` page: the course in brief, then the booking form while
 * it takes bookings, or a friendly way to reach Sofie once it is full or
 * over. A booking that is made moves on to its own page (`/booking/$token`),
 * which is `onBook`'s to do.
 *
 * @internal Exported for tests.
 */
export function BookingPageView(props: {
  course: PublicCourse;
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
      <p className="mt-3">
        <Link className="noir-course__more" hash={FAQ_HASH} to="/">
          {m.book_faq_link()}
        </Link>
      </p>
      <div className="mt-8">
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
