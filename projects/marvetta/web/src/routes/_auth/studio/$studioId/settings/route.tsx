import { createFileRoute, Outlet } from "@tanstack/react-router";

import { SettingsLayoutView } from "@/components/manage/settings/settings-layout";
import { m } from "@/paraglide/messages";

/** The settings sections; each loads `studios.settings` itself. */
export const Route = createFileRoute("/_auth/studio/$studioId/settings")({
  head: () => ({ meta: [{ title: m.settings_meta_title() }] }),
  component: SettingsLayout,
});

function SettingsLayout() {
  const params = Route.useParams();
  return (
    <SettingsLayoutView studioId={params.studioId}>
      <Outlet />
    </SettingsLayoutView>
  );
}
