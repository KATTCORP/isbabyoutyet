import { Link } from "@tanstack/react-router";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/manage/ui";
import { m } from "@/paraglide/messages";

const TABS = [
  { exact: true, label: m.settings_tab_studio, to: "/studio/$studioId/settings" },
  { exact: false, label: m.settings_tab_address, to: "/studio/$studioId/settings/address" },
  { exact: false, label: m.settings_tab_look, to: "/studio/$studioId/settings/look" },
  { exact: false, label: m.settings_tab_website, to: "/studio/$studioId/settings/website" },
  { exact: false, label: m.settings_tab_booking, to: "/studio/$studioId/settings/booking" },
] as const;

/**
 * The settings frame: the page title and a row of section tabs (real links,
 * so each section has its own URL), with the section below.
 *
 * @internal
 */
export function SettingsLayoutView(props: { children: ReactNode; studioId: Id<"studios"> }) {
  return (
    <div className="flex flex-col">
      <PageHeader
        actions={null}
        description={m.settings_description()}
        eyebrow={null}
        title={m.settings_title()}
      />
      <nav
        aria-label={m.settings_nav_label()}
        className="-mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-border/70 px-4 sm:mx-0 sm:px-0"
      >
        {TABS.map((tab) => (
          <Link
            activeOptions={{ exact: tab.exact }}
            className="relative shrink-0 px-3 pt-1 pb-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-foreground data-[status=active]:after:absolute data-[status=active]:after:inset-x-2 data-[status=active]:after:-bottom-px data-[status=active]:after:h-0.5 data-[status=active]:after:rounded-full data-[status=active]:after:bg-studio"
            key={tab.to}
            params={{ studioId: props.studioId }}
            to={tab.to}
          >
            {tab.label()}
          </Link>
        ))}
      </nav>
      {props.children}
    </div>
  );
}
