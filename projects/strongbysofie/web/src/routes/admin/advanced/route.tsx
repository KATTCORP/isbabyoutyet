import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/advanced")({
  head: () => ({ meta: [{ title: `${m.admin_advanced_title()} · ${m.app_name()}` }] }),
  component: AdvancedLayout,
});

const TAB = "inline-flex min-h-10 items-center border-b-2 px-3 text-sm font-semibold";
// Colours apart from `TAB`, as in the admin's menu (`admin-shell.tsx`).
const TAB_ACTIVE = "border-primary text-foreground";
const TAB_INACTIVE = "border-transparent text-muted-foreground hover:text-foreground";

/**
 * Avancerat: what happens behind the scenes, a tab each. Activity (the
 * machines' log and diagrams) and API keys (the MCP server's); more can
 * join the list.
 */
function AdvancedLayout() {
  return (
    <section className="space-y-6">
      <nav aria-label={m.admin_advanced_tabs()} className="border-b border-border">
        <ul className="-mb-px flex flex-wrap gap-1">
          <li>
            <Link
              activeProps={{ "aria-current": "page", className: TAB_ACTIVE }}
              className={TAB}
              inactiveProps={{ className: TAB_INACTIVE }}
              to="/admin/advanced/activity"
            >
              {m.admin_tab_activity()}
            </Link>
          </li>
          <li>
            <Link
              activeProps={{ "aria-current": "page", className: TAB_ACTIVE }}
              className={TAB}
              inactiveProps={{ className: TAB_INACTIVE }}
              to="/admin/advanced/api-keys"
            >
              {m.admin_tab_api_keys()}
            </Link>
          </li>
        </ul>
      </nav>
      <Outlet />
    </section>
  );
}
