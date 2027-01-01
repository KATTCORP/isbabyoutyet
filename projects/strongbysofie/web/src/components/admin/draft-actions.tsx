import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { hasEnded } from "@strongbysofie/backend/src/courseRules";
import { Button } from "@workspace/ui/components/button";
import { toast } from "sonner";

import { DeleteCourseButton } from "@/components/admin/delete-course-button";
import { PublishCourseButton } from "@/components/admin/publish-course";
import type { PublishCourses } from "@/components/admin/publish-course";
import type { AdminCourseSummary, CourseBookingCount } from "@/lib/admin-courses";
import { courseErrorMessage } from "@/lib/course-errors";
import { localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Deletes one course (`courses.remove`); rejects with the backend's error. */
export type DeleteCourse = (id: Id<"courses">) => Promise<void>;

/** What decides what can be done with a draft, and how to do it. */
export type DraftContext = {
  readonly count: CourseBookingCount;
  readonly locale: Locale;
  readonly onDelete: DeleteCourse;
  readonly onPublish: PublishCourses;
  /** `YYYY-MM-DD`, in Stockholm. */
  readonly today: string;
};

/** A draft is only deleted from a list while nobody has a place on it. */
function isUnbooked(count: CourseBookingCount) {
  return count.booked + count.paid + count.free === 0;
}

/** For a draft whose last class has passed: why it can't be published, and what to do instead. */
export function PastDraftNote(props: { context: DraftContext; course: AdminCourseSummary }) {
  if (!hasEnded({ course: props.course, today: props.context.today })) {
    return null;
  }
  return (
    <span className="block text-sm" data-past-draft="">
      {isUnbooked(props.context.count) ? m.admin_draft_past() : m.admin_draft_past_booked()}
    </span>
  );
}

/**
 * A draft's buttons, in the course list and the overview's to-do:
 * "Publicera" until its last class has passed (the backend refuses after
 * that), and "Ta bort" while it has no bookings, quiet beside "Publicera"
 * and plain to see once it is all that is left to do.
 */
export function DraftActions(props: { context: DraftContext; course: AdminCourseSummary }) {
  const context = props.context;
  const course = props.course;
  const past = hasEnded({ course, today: context.today });
  const title = localized(course.title, context.locale);
  return (
    <>
      {past ? null : (
        <PublishCourseButton
          course={course}
          locale={context.locale}
          onPublish={context.onPublish}
        />
      )}
      {isUnbooked(context.count) ? (
        <DeleteCourseButton
          draft
          onDelete={async () => {
            await context.onDelete(course._id).then(
              () => {
                toast.success(m.admin_delete_done({ title }));
              },
              (error) => {
                toast.error(courseErrorMessage({ error, fallback: m.admin_delete_failed() }));
              },
            );
          }}
          title={title}
          trigger={
            <Button
              aria-label={m.admin_delete_row_label({ title })}
              className={past ? "h-11" : "h-11 text-muted-foreground"}
              type="button"
              variant={past ? "destructive" : "ghost"}
            >
              {m.admin_delete_confirm()}
            </Button>
          }
        />
      ) : null}
    </>
  );
}
