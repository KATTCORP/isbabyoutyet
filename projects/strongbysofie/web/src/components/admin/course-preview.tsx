import type { Control } from "react-hook-form";
import { useWatch } from "react-hook-form";

import { NoirCourse } from "@/components/designs/noir/noir-course-card";
import { previewCourse } from "@/lib/course-form";
import type { CourseFormValues, CourseInput, VenueOption } from "@/lib/course-form";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * The course's card as visitors will see it on the home page, drawn from
 * what is in the form right now, at the venue chosen: as when it is open
 * and nobody has booked. Its button and links lead nowhere here.
 */
export function CoursePreview(props: {
  control: Control<CourseFormValues, unknown, CourseInput>;
  locale: Locale;
  venues: ReadonlyArray<VenueOption>;
}) {
  const [
    format,
    kind,
    prices,
    sessions,
    spotsPerSession,
    startDate,
    summaryEn,
    summarySv,
    titleEn,
    titleSv,
    venueId,
    weeks,
  ] = useWatch({
    control: props.control,
    name: [
      "format",
      "kind",
      "prices",
      "sessions",
      "spotsPerSession",
      "startDate",
      "summaryEn",
      "summarySv",
      "titleEn",
      "titleSv",
      "venueId",
      "weeks",
    ],
  });
  const course = previewCourse(
    {
      format,
      kind,
      prices,
      sessions,
      spotsPerSession,
      startDate,
      status: "open",
      summaryEn,
      summarySv,
      titleEn,
      titleSv,
      venueId,
      weeks,
    },
    props.venues,
  );
  return (
    <div className="noir" data-course-preview="">
      <div className="noir-light noir-light--paper p-5">
        {course === null ? (
          <p className="noir-ash">{m.admin_course_preview_empty()}</p>
        ) : (
          <NoirCourse book="preview" course={course} locale={props.locale} />
        )}
      </div>
    </div>
  );
}
