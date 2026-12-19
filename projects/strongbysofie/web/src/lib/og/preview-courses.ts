/**
 * Made-up courses for `/og/preview`, where the share images can be looked
 * at in every state without touching a backend: the placeholder courses the
 * designs use (two open, one full), and two more, so the home page's image
 * has more than it can list.
 */
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

const [MAMMA_SPRING, WOMEN_SPRING] = PLACEHOLDER_COURSES;

const EXTRA: ReadonlyArray<PublicCourse> =
  MAMMA_SPRING === undefined || WOMEN_SPRING === undefined
    ? []
    : [
        {
          ...WOMEN_SPRING,
          id: "preview-tjej-evening",
          sessions: WOMEN_SPRING.sessions.map((session) => ({ ...session, spotsLeft: 0 })),
          slug: "tjejpasset-kvall-2027",
          startDate: "2027-02-07",
          status: "full",
          title: { en: "Women's muay thai, evenings", sv: "Tjejpasset kväll" },
        },
        {
          ...MAMMA_SPRING,
          id: "preview-mamma-summer",
          slug: "mammatraning-sommar-2027",
          startDate: "2027-05-04",
          title: { en: "Postnatal training, summer", sv: "Mammaträning sommar" },
        },
      ];

/** Earliest start first, as `courses.listPublic` gives them. */
export const PREVIEW_COURSES: ReadonlyArray<PublicCourse> = [
  ...PLACEHOLDER_COURSES,
  ...EXTRA,
].toSorted((a, b) => a.startDate.localeCompare(b.startDate));

/** The day the preview is drawn on: the first course's start, so none is ever over. */
export const PREVIEW_TODAY = PREVIEW_COURSES[0]?.startDate ?? "2026-01-01";
