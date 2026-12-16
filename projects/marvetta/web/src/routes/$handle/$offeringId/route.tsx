import { studioLocale } from "@marvetta/backend/src/i18n";
import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use } from "react";

import { OfferingPageView } from "@/components/site/offering-view";
import { StudioNotFoundView } from "@/components/site/site-not-found";
import { localizedIn } from "@/lib/format";
import { minuteNow } from "@/lib/now";
import { found, useStudioSite } from "@/lib/studio-page";
import { studioHead } from "@/lib/studio-seo";
import { useViewerTimeZone } from "@/lib/use-viewer-time-zone";
import { m } from "@/paraglide/messages";

/**
 * One offering's page, at `/{slug}/{offeringId}`. Offerings have no slug of
 * their own: titles are written in two languages and can be renamed any
 * time, while the id never changes, so a shared link keeps working. An id
 * that isn't this studio's published offering is a 404 inside the site.
 */
export const Route = createFileRoute("/$handle/$offeringId")({
  loader: async (opts) => {
    const slug = opts.params.handle;
    const now = minuteNow();
    const [handles, data] = await load(opts.context.queryClient, {
      offering: swr(convexQuery(api.publicStudio.offering), {
        now,
        offeringId: opts.params.offeringId,
      }),
      page: swr(convexQuery(api.publicStudio.page), { slug }),
    });
    const page = data.page;
    if (page?.kind !== "studio") {
      return { head: null, offering: handles.offering };
    }
    if (data.offering?.studio._id !== page.studio._id) {
      throw notFound();
    }
    const locale = studioLocale({ studio: page.studio, wanted: opts.context.localeChoice() });
    const studio = page.studio;
    const offering = data.offering.offering;
    return {
      head: studioHead({
        description:
          localizedIn(offering.summary, locale) || localizedIn(offering.description, locale),
        jsonLd: null,
        locale,
        path: `/${offering._id}`,
        studio,
        title: m.site_offering_meta_title(
          { studio: studio.name, title: localizedIn(offering.title, locale) },
          { locale },
        ),
      }),
      offering: handles.offering,
    };
  },
  head: (ctx) => ctx.loaderData?.head ?? {},
  component: OfferingPage,
  notFoundComponent: OfferingGone,
});

function OfferingPage() {
  const data = Route.useLoaderData();
  const site = useStudioSite();
  const [offeringThenable] = useQuery(convexQuery(api.publicStudio.offering), data.offering);
  const detail = found(use(offeringThenable));
  const viewerTimeZone = useViewerTimeZone();
  const studio = site.page.studio;

  return (
    <OfferingPageView
      course={detail.course}
      locale={site.locale}
      offering={detail.offering}
      sessions={detail.sessions}
      studio={studio}
      viewerTimeZone={viewerTimeZone}
    >
      <Outlet />
    </OfferingPageView>
  );
}

function OfferingGone() {
  const locale = useStudioSite().locale;
  return (
    <StudioNotFoundView
      body={m.site_offering_not_found_body({}, { locale })}
      title={m.site_offering_not_found_title({}, { locale })}
    />
  );
}
