import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { TabHook } from "@/components/designs/wraps/wraps-ui";
import {
  courseDaysShort,
  courseStartShort,
  localized,
  lowestPrice,
  priceLabel,
} from "@/lib/course-format";
import type { QuickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type WrapsQuickBookProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

/**
 * Every course she can book, each a blush velcro tab straight to booking,
 * under a little woven label. On a phone the tabs are pinned over the foot
 * of the hero photo so they are in the first screen.
 */
export function WrapsQuickBook(props: WrapsQuickBookProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="wraps-quick">
      <p aria-hidden="true" className="wraps-label wraps-band wraps-band--berry wraps-quick__label">
        {m.quick_book_label()}
      </p>
      <ul className="wraps-quick__list">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <QuickBookTab course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a className="wraps-link mt-2 inline-flex min-h-11 items-center" href="#courses">
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

type QuickBookTabProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function QuickBookTab(props: QuickBookTabProps) {
  const from = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="wraps-quick__tab" course={props.course}>
      <span className="wraps-quick__text">
        <span className="wraps-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="wraps-quick__meta">
          <span className="wraps-quick__when">
            <span>{courseDaysShort(props.course, props.locale)}</span>
            <span>{m.course_starts({ date: courseStartShort(props.course, props.locale) })}</span>
          </span>
          {from === null ? null : (
            <span className="wraps-quick__price">
              {m.quick_book_from_price({ price: priceLabel(from, props.locale) })}
            </span>
          )}
        </span>
      </span>
      <TabHook />
    </BookLink>
  );
}
