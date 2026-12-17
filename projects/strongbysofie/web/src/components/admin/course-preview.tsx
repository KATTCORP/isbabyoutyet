import type { Control } from "react-hook-form";
import { useWatch } from "react-hook-form";

import { CourseCard } from "@/components/course-card";
import { SITE_PAGE } from "@/components/site-ui";
import { previewCourse } from "@/lib/course-form";
import type { CourseFormValues, CourseInput } from "@/lib/course-form";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * The course's card as visitors will see it on the home page, drawn from
 * what is in the form right now: as when it is open and nobody has booked.
 * Its button and links lead nowhere here.
 */
export function CoursePreview(props: {
  control: Control<CourseFormValues, unknown, CourseInput>;
  locale: Locale;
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
    venueAddress,
    venueCity,
    venueName,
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
      "venueAddress",
      "venueCity",
      "venueName",
      "weeks",
    ],
  });
  const course = previewCourse({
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
    venueAddress,
    venueCity,
    venueName,
    weeks,
  });
  return (
    <div className={SITE_PAGE} data-course-preview="">
      <div className="surface-paper p-5">
        {course === null ? (
          <p className="text-muted-foreground">{m.admin_course_preview_empty()}</p>
        ) : (
          <CourseCard book="preview" course={course} locale={props.locale} />
        )}
      </div>
    </div>
  );
}
