import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { VenueFormView } from "@/components/admin/venues-view";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/venues/$venueId")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      venues: swr(convexQuery(api.venues.list), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_venue_edit_title()} · ${m.app_name()}` }] }),
  component: EditVenuePage,
});

function EditVenuePage() {
  // Re-render on an in-place language switch.
  useLocale();
  const venueId = Route.useParams({ select: (params) => params.venueId });
  const router = useRouter();
  const [venuesThenable] = useQuery(convexQuery(api.venues.list), Route.useLoaderData().venues);
  const venue = (use(venuesThenable) ?? []).find((candidate) => candidate._id === venueId);
  const updateVenue = useMutation(api.venues.update);

  if (venue === undefined) {
    return (
      <section className="space-y-4">
        <h1 className="font-display text-5xl uppercase">{m.admin_venue_not_found()}</h1>
        <Link className={TEXT_LINK} to="/admin/venues">
          {m.admin_venue_back()}
        </Link>
      </section>
    );
  }
  const id = venue._id;
  return (
    <VenueFormView
      courseCount={venue.courses}
      // A fresh form for each venue, so its values never carry over.
      key={id}
      onSave={async (next) => {
        await updateVenue({ id, venue: next });
        toast.success(m.admin_venue_saved());
        await router.navigate({ to: "/admin/venues" });
      }}
      submitLabel={m.admin_venue_save()}
      title={m.admin_venue_edit_title()}
      venue={venue}
    />
  );
}
