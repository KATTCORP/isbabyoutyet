import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { anchorHref, ROUND_IDS } from "@/components/designs/kinetic/kinetic-links";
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

type KineticQuickBookProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

/**
 * The courses she can book, right under the timer: one lifted paper row
 * each, the whole row the link, with a round coral start button.
 */
export function KineticQuickBook(props: KineticQuickBookProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="kt-quick">
      <p aria-hidden="true" className="kt-quick__label">
        {m.quick_book_label()}
      </p>
      <ul className="kt-quick__list">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <QuickBookRow course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a className="kt-link kt-quick__more" href={anchorHref(ROUND_IDS.courses)}>
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

type QuickBookRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function QuickBookRow(props: QuickBookRowProps) {
  const from = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="kt-quick__row" course={props.course}>
      <span className="kt-quick__text">
        <span className="kt-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="kt-quick__meta">
          <span className="kt-quick__when">
            <span>{courseDaysShort(props.course, props.locale)}</span>
            <span>{m.course_starts({ date: courseStartShort(props.course, props.locale) })}</span>
          </span>
          {from === null ? null : (
            <span className="kt-quick__price">
              {m.quick_book_from_price({ price: priceLabel(from, props.locale) })}
            </span>
          )}
        </span>
      </span>
      <span aria-hidden="true" className="kt-quick__go" />
    </BookLink>
  );
}
