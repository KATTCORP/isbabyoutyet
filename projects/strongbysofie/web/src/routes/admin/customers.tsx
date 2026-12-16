import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { use } from "react";

import { CustomersView } from "@/components/admin/customers-view";
import { customersFromBookings } from "@/lib/customers";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/customers")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      bookings: swr(convexQuery(api.bookings.listAll), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_customers_title()} · ${m.app_name()}` }] }),
  component: CustomersPage,
});

function CustomersPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const [bookingsThenable] = useQuery(
    convexQuery(api.bookings.listAll),
    Route.useLoaderData().bookings,
  );
  // Customers aren't stored: they are read off the bookings. `null` only for
  // non-admins, whom the layout never shows this page.
  const customers = customersFromBookings(use(bookingsThenable) ?? []);

  return <CustomersView customers={customers} locale={locale} />;
}
