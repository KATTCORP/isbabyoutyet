import type { CourseKind } from "@strongbysofie/backend/src/courses";

import { cn } from "@workspace/ui/lib/utils";

import { FOLD, FOLD_SUMMARY, FoldSign } from "@/components/site-ui";
import { bookingTerms } from "@/lib/booking-terms";
import { m } from "@/paraglide/messages";

/** The booking terms of a kind of course, folded away until opened. */
export function BookingTerms(props: { kind: CourseKind }) {
  return (
    <details className={cn(FOLD, "border-t")}>
      <summary className={FOLD_SUMMARY}>
        <span>{m.book_terms_summary()}</span>
        <FoldSign />
      </summary>
      <ol className="grid list-decimal gap-3 pb-6 pl-5 text-base text-muted-foreground">
        {bookingTerms[props.kind].map((term) => (
          <li key={term()}>{term()}</li>
        ))}
      </ol>
    </details>
  );
}
