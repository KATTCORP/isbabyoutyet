import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link, notFound } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { BookingConfirmationView } from "@/components/booking/booking-confirmation";
import { BookingFormView } from "@/components/booking/booking-form";
import { CourseBrief } from "@/components/booking/course-brief";
import { NoirFooter } from "@/components/designs/noir/noir-sections";
import { NoirIcon, NoirLogo } from "@/components/designs/noir/noir-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import type { StartBookingArgs } from "@/lib/bookings";
import { localized } from "@/lib/course-format";
import { isBookable } from "@/lib/course-spots";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { useBookingConfirmation } from "@/lib/use-booking-confirmation";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The home page's questions section. */
const FAQ_HASH = "faq";

/** The page's frame: black above and below, as on the home page, and a paper page between. */
function BookingShell(props: { children: ReactNode }) {
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-[76rem] items-center justify-between gap-4 px-5 py-2 sm:px-8 lg:px-10 lg:py-3">
        <Link aria-label={m.book_home_label()} className="flex min-h-11 items-center" to="/">
          <NoirLogo className="w-[6.5rem] lg:w-[9rem]" />
        </Link>
        <LocaleSwitcher />
      </header>
      <main className="noir-light noir-light--paper noir-book">
        <div className="mx-auto max-w-[40rem] px-5 pt-8 pb-16 sm:px-8 sm:pt-14 sm:pb-24">
          {props.children}
        </div>
      </main>
      <NoirFooter hasDesignsLink={false} />
    </div>
  );
}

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
 * over. After a booking it shows the confirmation in the form's place, from
 * what `bookings.start` answered. That answer is only in memory
 * (`useBookingConfirmation`), so a reload is an empty form again.
 *
 * `course` is `null` once the course is gone (an admin deleted or
 * unpublished it while the page was open): not found, unless a
 * confirmation is showing, which doesn't need the course any more.
 *
 * @internal Exported for tests.
 */
export function BookingPageView(props: {
  course: PublicCourse | null;
  locale: Locale;
  onBook: (args: StartBookingArgs) => Promise<BookingConfirmation>;
  /** Offer the form's "fill in test data" button: local dev and previews only. */
  testData: boolean;
}) {
  const booked = useBookingConfirmation();
  if (booked.confirmation !== null) {
    return (
      <BookingShell>
        <BookingConfirmationView confirmation={booked.confirmation} locale={props.locale} />
      </BookingShell>
    );
  }
  const course = props.course;
  if (course === null) {
    throw notFound();
  }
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
            onBooked={booked.showConfirmation}
            testData={props.testData}
          />
        ) : (
          <NotBookable course={course} locale={props.locale} />
        )}
      </div>
    </BookingShell>
  );
}
