import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { useFormState } from "react-hook-form";
import type { Control, FieldValues } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { CourseWhen } from "@/components/admin/course-when";
import { coursePricesLabel } from "@/lib/admin-courses";
import type { AdminCourseSummary } from "@/lib/admin-courses";
import { localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * Sets courses `open`. Resolves once every one is published; rejects with
 * an `Error` whose message Sofie can read (`publishCourses`) otherwise.
 */
export type PublishCourses = (ids: ReadonlyArray<Id<"courses">>) => Promise<void>;

/** A failed publish as the form's `root` error: `PublishCourses` rejects with a readable message. */
function publishFailure(error: Error) {
  return {
    message: error.message || m.admin_publish_failed(),
    type: "publish",
  } satisfies { message: string; type: string };
}

/** Why publishing failed, under the dialog's text. */
function PublishProblem<TValues extends FieldValues, TOutput>(props: {
  control: Control<TValues, unknown, TOutput>;
}) {
  const formState = useFormState({ control: props.control });
  const problem = formState.errors.root;
  return problem?.message ? (
    <p className="text-sm font-semibold text-destructive" role="alert">
      {problem.message}
    </p>
  ) : null;
}

/** A draft in a publish dialog: its name, when, and what it costs, to check before it goes live. */
function DraftFacts(props: { course: AdminCourseSummary; locale: Locale }) {
  return (
    <>
      <span className="block font-semibold">{localized(props.course.title, props.locale)}</span>
      <span className="block text-sm text-muted-foreground">
        <CourseWhen course={props.course} locale={props.locale} />
        {" · "}
        {coursePricesLabel(props.course, props.locale)}
      </span>
    </>
  );
}

/**
 * "Publicera" for one draft, after a question that says what publishing
 * does: the course shows on the site and can be booked. The dialog says
 * why, and stays open, if the backend refuses (a draft whose date has
 * passed can't be opened).
 *
 * @internal Exported for tests.
 */
export function PublishCourseButton(props: {
  course: AdminCourseSummary;
  locale: Locale;
  onPublish: PublishCourses;
}) {
  const form = useStandardForm({
    defaultValues: {},
    schema: z.object({}),
    // No fields: nothing typed to lose.
    unsaved: "lose",
  });
  const title = localized(props.course.title, props.locale);
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button className="h-11" data-publish={props.course.slug} type="button" />}
      >
        {m.admin_publish()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_publish_title({ title })}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_publish_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <Form
          confirm={null}
          form={form}
          handleSubmit={async () => {
            await props.onPublish([props.course._id]).then(
              () => {
                toast.success(m.admin_publish_done({ title }));
              },
              (error) => {
                form.setError("root", publishFailure(error));
              },
            );
          }}
        >
          <div className="grid gap-4">
            <p className="rounded-md border border-border p-3">
              <DraftFacts course={props.course} locale={props.locale} />
            </p>
            <PublishProblem control={form.control} />
            <AlertDialogFooter>
              <AlertDialogCancel>{m.admin_publish_cancel()}</AlertDialogCancel>
              <SubmitButton>{m.admin_publish_confirm()}</SubmitButton>
            </AlertDialogFooter>
          </div>
        </Form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const publishManySchema = z.object({
  ids: z.array(z.string()).min(1, m.admin_publish_many_none()),
});

/**
 * "Publicera flera": tick the drafts to publish, in a dialog that says what
 * publishing does, then publish them together. None is ticked to begin
 * with, so nothing goes live by mistake.
 *
 * @internal Exported for tests.
 */
export function PublishDraftsButton(props: {
  drafts: ReadonlyArray<AdminCourseSummary>;
  locale: Locale;
  onPublish: PublishCourses;
}) {
  const form = useStandardForm({
    defaultValues: { ids: [] },
    schema: publishManySchema,
    // A few ticks, quickly ticked again: closing the dialog doesn't ask.
    unsaved: "lose",
  });
  const idsError = form.formState.errors.ids?.message;
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button className="h-11" data-publish-many="" type="button" variant="secondary" />}
      >
        {m.admin_publish_many()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_publish_many_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_publish_many_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <Form
          confirm={null}
          form={form}
          handleSubmit={async (values) => {
            const ids = props.drafts
              .filter((draft) => values.ids.includes(draft._id))
              .map((draft) => draft._id);
            await props.onPublish(ids).then(
              () => {
                form.reset();
                toast.success(m.admin_publish_many_done({ count: ids.length }));
              },
              (error) => {
                form.setError("root", publishFailure(error));
              },
            );
          }}
        >
          <div className="grid gap-4">
            <fieldset className="grid max-h-[50vh] gap-2 overflow-y-auto">
              <legend className="sr-only">{m.admin_publish_many_title()}</legend>
              {props.drafts.map((draft) => (
                <label
                  className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border p-3 has-checked:border-primary has-checked:bg-primary/10"
                  key={draft._id}
                >
                  <input
                    className="mt-1 size-5 shrink-0 accent-primary"
                    type="checkbox"
                    value={draft._id}
                    {...form.register("ids")}
                  />
                  <span>
                    <DraftFacts course={draft} locale={props.locale} />
                  </span>
                </label>
              ))}
            </fieldset>
            {idsError ? (
              <p className="text-sm font-semibold text-destructive" role="alert">
                {idsError}
              </p>
            ) : null}
            <PublishProblem control={form.control} />
            <AlertDialogFooter>
              <AlertDialogCancel>{m.admin_publish_cancel()}</AlertDialogCancel>
              <SubmitButton>{m.admin_publish_many_confirm()}</SubmitButton>
            </AlertDialogFooter>
          </div>
        </Form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
