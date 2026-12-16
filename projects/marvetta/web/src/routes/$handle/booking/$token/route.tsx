import { studioLocale } from "@marvetta/backend/src/i18n";
import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { BookingLinkView } from "@/components/site/booking-view";
import { StudioNotFoundView } from "@/components/site/site-not-found";
import { bookingCalendarPath, bookingPath } from "@/lib/booking-calendar";
import { minuteNow } from "@/lib/now";
import { noIndexMeta, privatePageHeaders } from "@/lib/robots";
import { lenient } from "@/lib/search-params";
import { appOrigin } from "@/lib/site";
import { found, useStudioSite } from "@/lib/studio-page";
import { useViewerTimeZone } from "@/lib/use-viewer-time-zone";
import { m } from "@/paraglide/messages";

/** `?new=true` right after booking: the page greets you as the confirmation. */
const searchSchema = z.object({
  new: lenient(z.boolean()),
});

/**
 * The client's booking link, `/{slug}/booking/{token}`: private (never
 * indexed or cached), the confirmation screen, and where they add the
 * booking to a calendar or cancel it. A token from another studio moves to
 * that studio's address.
 */
export const Route = createFileRoute("/$handle/booking/$token")({
  validateSearch: searchSchema,
  loader: async (opts) => {
    const slug = opts.params.handle;
    const [handles, data] = await load(opts.context.queryClient, {
      booking: swr(convexQuery(api.booking.byToken), {
        now: minuteNow(),
        token: opts.params.token,
      }),
      page: swr(convexQuery(api.publicStudio.page), { slug }),
    });
    const page = data.page;
    if (page?.kind !== "studio") {
      return { booking: handles.booking, title: null };
    }
    if (!data.booking) {
      throw notFound();
    }
    if (data.booking.studio._id !== page.studio._id) {
      throw redirect({
        href: bookingPath({ slug: data.booking.studio.slug, token: opts.params.token }),
        replace: true,
      });
    }
    const locale = studioLocale({ studio: page.studio, wanted: opts.context.localeChoice() });
    return {
      booking: handles.booking,
      title: m.site_booking_meta_title({ studio: page.studio.name }, { locale }),
    };
  },
  head: (ctx) => ({
    meta: [...(ctx.loaderData?.title ? [{ title: ctx.loaderData.title }] : []), ...noIndexMeta()],
  }),
  headers: privatePageHeaders,
  component: BookingPage,
  notFoundComponent: BookingGone,
});

function BookingPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const site = useStudioSite();
  const [bookingThenable] = useQuery(convexQuery(api.booking.byToken), data.booking);
  const view = found(use(bookingThenable));
  const viewerTimeZone = useViewerTimeZone();
  const locale = site.locale;
  const link = `${appOrigin()}${bookingPath({ slug: view.studio.slug, token: params.token })}`;

  return (
    <BookingLinkView
      calendarHref={bookingCalendarPath(params.token)}
      fresh={search.new === true}
      link={link}
      locale={locale}
      onCopyLink={() => {
        void navigator.clipboard.writeText(link).then(() => {
          toast.success(m.site_booking_copied({}, { locale }));
        });
      }}
      view={view}
      viewerTimeZone={viewerTimeZone}
    >
      <Outlet />
    </BookingLinkView>
  );
}

function BookingGone() {
  const locale = useStudioSite().locale;
  return (
    <StudioNotFoundView
      body={m.site_booking_not_found_body({}, { locale })}
      title={m.site_booking_not_found_title({}, { locale })}
    />
  );
}
