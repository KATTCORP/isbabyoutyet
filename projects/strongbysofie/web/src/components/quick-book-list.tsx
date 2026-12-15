import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import {
  courseDaysShort,
  courseStartShort,
  localized,
  lowestPrice,
  priceLabel,
} from "@/lib/course-format";
import { quickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type QuickBookListProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

function fromPrice(course: PublicCourse, locale: Locale) {
  const lowest = lowestPrice(course);
  return lowest === null ? null : m.quick_book_from_price({ price: priceLabel(lowest, locale) });
}

/**
 * The home page's quick way to book: every open course as one big link, right
 * under the headline, so it is in the first screen of a phone. Renders
 * nothing while no course is open.
 */
export function QuickBookList(props: QuickBookListProps) {
  const listed = quickBook(props.courses);
  if (listed.courses.length === 0) {
    return null;
  }
  return (
    <nav aria-label={m.quick_book_label()} className="mt-6 max-w-xl">
      <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase">
        {m.quick_book_label()}
      </p>
      <ul className="mt-3 grid gap-2">
        {listed.courses.map((course) => (
          <li key={course.id}>
            <BookLink
              ariaLabel={null}
              className="group flex min-h-16 items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-2.5 transition-colors hover:border-accent focus-visible:border-accent"
              course={course}
            >
              <span>
                <span className="block font-display text-2xl leading-none uppercase">
                  {localized(course.title, props.locale)}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {[
                    courseDaysShort(course, props.locale),
                    m.course_starts({ date: courseStartShort(course, props.locale) }),
                    fromPrice(course, props.locale),
                  ]
                    .filter((part) => part !== null)
                    .join(" · ")}
                </span>
              </span>
              <span className="shrink-0 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground uppercase">
                {m.course_book()}
              </span>
            </BookLink>
          </li>
        ))}
      </ul>
      {listed.hasMore ? (
        <a className="mt-3 inline-block text-sm underline underline-offset-4" href="#courses">
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}
