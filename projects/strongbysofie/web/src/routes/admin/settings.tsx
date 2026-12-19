import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";

import { CalendarFeedCard } from "@/components/admin/calendar-feed-card";
import { NotificationsCard } from "@/components/admin/notifications-card";
import { ReceiptSeriesCard } from "@/components/admin/receipt-series-card";
import { SettingsView } from "@/components/admin/settings-view";
import { adminCalendarLinks } from "@/lib/admin-calendar";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { siteOrigin } from "@/lib/site-url";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/settings")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      calendar: swr(convexQuery(api.calendarFeed.getToken), {}),
      notifications: swr(convexQuery(api.admins.getNotifications), {}),
      receiptSeries: swr(convexQuery(api.settings.getReceiptSeries), {}),
      seller: swr(convexQuery(api.settings.getSeller), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_settings_title()} · ${m.app_name()}` }] }),
  component: SettingsPage,
});

function SettingsPage() {
  // Re-render on an in-place language switch.
  useLocale();
  const handles = Route.useLoaderData();
  const [sellerThenable] = useQuery(convexQuery(api.settings.getSeller), handles.seller);
  const [calendarThenable] = useQuery(convexQuery(api.calendarFeed.getToken), handles.calendar);
  // `null` only for non-admins, whom the layout never shows this page.
  const seller = use(sellerThenable)?.seller ?? null;
  const saveSeller = useMutation(api.settings.saveSeller);
  const token = use(calendarThenable)?.token ?? null;
  const rotateCalendar = useMutation(api.calendarFeed.rotate);
  const [notificationsThenable] = useQuery(
    convexQuery(api.admins.getNotifications),
    handles.notifications,
  );
  const bookingNotifications = use(notificationsThenable)?.bookingNotifications ?? true;
  const setNotifications = useMutation(api.admins.setNotifications);
  const [receiptSeriesThenable] = useQuery(
    convexQuery(api.settings.getReceiptSeries),
    handles.receiptSeries,
  );
  const receiptSeries = use(receiptSeriesThenable);
  const setNextReceiptNumber = useMutation(api.settings.setNextReceiptNumber);

  return (
    <div className="space-y-12">
      <SettingsView
        // A fresh form once the details exist, so it starts from what is saved.
        key={seller === null ? "new" : "saved"}
        onSave={async (next) => {
          await saveSeller({ seller: next });
        }}
        seller={seller}
        testData={hasDemoLogin}
      />
      {receiptSeries === null ? null : (
        <ReceiptSeriesCard
          // Starts again from what is saved whenever that moves (a receipt issued, another admin's change).
          key={`${receiptSeries.year}-${receiptSeries.next}`}
          onSave={async (next) => {
            await setNextReceiptNumber({ next, year: receiptSeries.year });
          }}
          series={receiptSeries}
        />
      )}
      <CalendarFeedCard
        links={token === null ? null : adminCalendarLinks({ siteUrl: siteOrigin(), token })}
        onRotate={async () => {
          await rotateCalendar({});
        }}
      />
      <NotificationsCard
        bookingNotifications={bookingNotifications}
        onChange={async (next) => {
          await setNotifications({ bookingNotifications: next });
        }}
      />
    </div>
  );
}
