import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { VenuesView } from "@/components/admin/venues-view";
import { venueAdminError } from "@/lib/admin-errors";
import { useLocale } from "@/lib/use-locale";
import { venueAdminErrorMessage } from "@/lib/venues";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/venues/")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      venues: swr(convexQuery(api.venues.list), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_venues_title()} · ${m.app_name()}` }] }),
  component: VenuesPage,
});

/** What a refused venue change says: the backend's reason, or `fallback`. */
function venueErrorMessage(opts: { error: Error; fallback: string }) {
  const refused = venueAdminError(opts.error);
  return refused === null ? opts.fallback : venueAdminErrorMessage(refused);
}

function VenuesPage() {
  // Re-render on an in-place language switch.
  useLocale();
  const [venuesThenable] = useQuery(convexQuery(api.venues.list), Route.useLoaderData().venues);
  // `null` only for non-admins, whom the layout never shows this page.
  const venues = use(venuesThenable) ?? [];
  const removeVenue = useMutation(api.venues.remove);
  const setDefault = useMutation(api.venues.setDefault);

  return (
    <VenuesView
      actions={{
        onDelete: async (id) => {
          await removeVenue({ id }).catch((error) => {
            toast.error(venueErrorMessage({ error, fallback: m.admin_venues_delete_failed() }));
          });
        },
        onMakeDefault: async (id) => {
          await setDefault({ id }).catch((error) => {
            toast.error(venueErrorMessage({ error, fallback: m.admin_venues_default_failed() }));
          });
        },
      }}
      venues={venues}
    />
  );
}
