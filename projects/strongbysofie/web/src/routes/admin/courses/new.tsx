import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";
import { z } from "zod";

import { CourseFormView } from "@/components/admin/course-form";
import { courseErrorMessage } from "@/lib/course-errors";
import { blankCourseFormValues, copiedCourseFormValues } from "@/lib/course-form";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { localized } from "@/lib/course-format";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

/** No course has this id, so `courses.get` answers `null` for it: a new course from nothing. */
const NO_COURSE = "";

/** Where a new course's unsaved edits are kept, whatever it started from. */
const NEW_COURSE_DRAFT = "course:new";

export const Route = createFileRoute("/admin/courses/new")({
  validateSearch: z.object({
    /** The id of a course to start from: the next round of the same thing. */
    copy: z.string().optional(),
    /** Start as a single class instead of a round. */
    single: z.boolean().optional(),
  }),
  loaderDeps: (opts) => ({ copy: opts.search.copy ?? NO_COURSE }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      copied: swr(convexQuery(api.courses.get), { id: opts.deps.copy }),
      seller: swr(convexQuery(api.settings.getSeller), {}),
      venue: swr(convexQuery(api.courses.newCourseVenue), {}),
    });
    return handles;
  },
  head: () => ({
    meta: [{ title: `${m.admin_new_course()} · ${m.app_name()}` }],
  }),
  component: NewCoursePage,
});

function NewCoursePage() {
  const locale = useLocale();
  const single = Route.useSearch({ select: (search) => search.single === true });
  const router = useRouter();
  const loaded = Route.useLoaderData();
  const [copiedThenable] = useQuery(convexQuery(api.courses.get), loaded.copied);
  const copied = use(copiedThenable);
  const [venueThenable] = useQuery(convexQuery(api.courses.newCourseVenue), loaded.venue);
  // `null` only for a visitor who isn't an admin, whom the layout turns away.
  const venue = use(venueThenable) ?? MALMO_MUAY_THAI;
  const [sellerThenable] = useQuery(convexQuery(api.settings.getSeller), loaded.seller);
  // The price labels say whether they include VAT, after the seller details.
  const priceVat = use(sellerThenable)?.seller?.vat ?? null;
  const createCourse = useMutation(api.courses.create);
  const format = single ? "single" : "round";

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-4xl uppercase sm:text-5xl">
          {single ? m.admin_new_single_class() : m.admin_new_course()}
        </h1>
        {copied ? (
          <p className="text-muted-foreground">
            {m.admin_course_copied_from({ course: localized(copied.title, locale) })}
          </p>
        ) : null}
      </div>
      <CourseFormView
        bookingCount={0}
        defaultValues={
          copied ? copiedCourseFormValues(copied) : blankCourseFormValues({ format, venue })
        }
        draftKey={NEW_COURSE_DRAFT}
        // A fresh form for each starting point, so nothing carries over.
        key={`${copied?._id ?? NO_COURSE}-${format}`}
        locale={locale}
        onSave={async (course) => {
          // `slug: null`: the backend makes the course's address from its title and start.
          await createCourse({ course: { ...course, slug: null } }).catch((error) => {
            throw new Error(courseErrorMessage({ error, fallback: m.admin_save_failed() }));
          });
          await router.navigate({ to: "/admin/courses" });
        }}
        priceVat={priceVat}
        submitLabel={m.admin_create_course()}
        testData={hasDemoLogin}
      />
    </section>
  );
}
