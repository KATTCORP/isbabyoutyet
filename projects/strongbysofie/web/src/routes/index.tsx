import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteHeader } from "@/components/site-header";
import { CourseList } from "@/components/course-list";
import { QuickBookList } from "@/components/quick-book-list";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
  component: HomePage,
});

function HomePage() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const handles = Route.useLoaderData();
  const courses = usePublicCourses(handles.courses);

  return (
    <>
      <SiteHeader />
      <main>
        {/* Tight on a phone, so the courses you can book are in the first screen. */}
        <section className="mx-auto flex max-w-6xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-16 lg:min-h-[calc(100dvh-4rem)]">
          <p className="text-sm font-semibold tracking-[0.2em] text-accent uppercase">
            {m.hero_kicker()}
          </p>
          <h1 className="mt-3 font-display text-[clamp(3.25rem,12vw,9rem)] leading-[0.85] uppercase">
            {m.hero_title()}
          </h1>
          <QuickBookList courses={courses} locale={locale} />
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">{m.hero_body()}</p>
        </section>
        <CourseList courses={courses} locale={locale} />
      </main>
    </>
  );
}
