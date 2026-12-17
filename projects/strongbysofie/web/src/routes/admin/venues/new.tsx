import { createFileRoute, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { toast } from "sonner";

import { VenueFormView } from "@/components/admin/venues-view";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/venues/new")({
  head: () => ({ meta: [{ title: `${m.admin_venue_new_title()} · ${m.app_name()}` }] }),
  component: NewVenuePage,
});

function NewVenuePage() {
  // Re-render on an in-place language switch.
  useLocale();
  const router = useRouter();
  const createVenue = useMutation(api.venues.create);
  return (
    <VenueFormView
      courseCount={0}
      onSave={async (venue) => {
        await createVenue({ venue });
        toast.success(m.admin_venue_saved());
        await router.navigate({ to: "/admin/venues" });
      }}
      submitLabel={m.admin_venue_create()}
      title={m.admin_venue_new_title()}
      venue={null}
    />
  );
}
