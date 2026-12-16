import type { CourseKind } from "@strongbysofie/backend/src/courses";

import { bookingTerms } from "@/lib/booking-terms";
import { m } from "@/paraglide/messages";

/** The booking terms of a kind of course, folded away until opened. */
export function BookingTerms(props: { kind: CourseKind }) {
  return (
    <details className="noir-fold border-t border-(--noir-line)">
      <summary>
        <span>{m.book_terms_summary()}</span>
        <span aria-hidden="true" className="noir-fold__sign" />
      </summary>
      <ol className="noir-ash grid list-decimal gap-3 pb-6 pl-5 text-base">
        {bookingTerms[props.kind].map((term) => (
          <li key={term()}>{term()}</li>
        ))}
      </ol>
    </details>
  );
}
