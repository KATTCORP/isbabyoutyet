import type { CourseKind } from "@strongbysofie/backend/src/courses";

import { m } from "@/paraglide/messages";

/**
 * The booking terms of each kind of course, in Sofie's order. Mammaträning's
 * are the ones the questions section shows; tjejträning has her tjejpasset
 * terms.
 */
export const bookingTerms = {
  mammatraning: [
    m.terms_binding,
    m.terms_makeup,
    m.terms_notice,
    m.terms_cancelled_session,
    m.terms_cancelled_round,
    m.terms_risk,
  ],
  tjejtraning: [
    m.terms_tjej_reservation,
    m.terms_tjej_refund,
    m.terms_tjej_illness,
    m.terms_tjej_cancellation,
    m.terms_tjej_risk,
  ],
} as const satisfies Record<CourseKind, ReadonlyArray<() => string>>;
