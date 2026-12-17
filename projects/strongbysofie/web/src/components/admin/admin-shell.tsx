import { Link } from "@tanstack/react-router";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import type { ReactNode } from "react";

import { NoirLogo } from "@/components/designs/noir/noir-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";

/** What the admin header needs to sign out. */
export type SignOutControl = {
  onSignOut: () => void;
  signingOut: boolean;
};

function SignOutButton(props: SignOutControl) {
  return (
    <Button
      aria-busy={props.signingOut}
      disabled={props.signingOut}
      onClick={props.onSignOut}
      size="sm"
      type="button"
      variant="outline"
    >
      {props.signingOut ? <Spinner className="size-4" /> : null}
      {m.admin_sign_out()}
    </Button>
  );
}

const NAV_LINK =
  "inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold tracking-wide whitespace-nowrap uppercase text-muted-foreground hover:text-foreground";
const NAV_LINK_ACTIVE = "border-primary text-foreground";

/**
 * The admin's sections. The overview is only "here" on its own page; the
 * others stay marked on the pages under them.
 */
function AdminNav() {
  return (
    <nav aria-label={m.admin_nav_label()} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1">
        <li>
          <Link
            activeOptions={{ exact: true }}
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin"
          >
            {m.admin_nav_overview()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/courses"
          >
            {m.admin_nav_courses()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/venues"
          >
            {m.admin_nav_venues()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/bookings"
          >
            {m.admin_nav_bookings()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/customers"
          >
            {m.admin_nav_customers()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/emails"
          >
            {m.admin_nav_emails()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/settings"
          >
            {m.admin_nav_settings()}
          </Link>
        </li>
        <li>
          <Link
            activeProps={{ className: NAV_LINK_ACTIVE }}
            className={NAV_LINK}
            to="/admin/api-keys"
          >
            {m.admin_nav_api_keys()}
          </Link>
        </li>
      </ul>
    </nav>
  );
}

/**
 * The frame of every admin page: wordmark, a link back to the site, the
 * signed-in email, language and sign-out, and under them the sections
 * (overview, courses, venues, bookings, customers, emails, settings, API
 * keys).
 */
export function AdminShell(props: { children: ReactNode; email: string; signOut: SignOutControl }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 sm:px-6">
      <header className="border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-4">
            <Link className="flex items-center gap-3" to="/admin">
              <NoirLogo className="w-24" />
              <span className="font-display text-2xl uppercase">{m.admin_title()}</span>
            </Link>
            <Link
              className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              to="/"
            >
              {m.admin_view_site()}
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{props.email}</span>
            <LocaleSwitcher />
            <SignOutButton {...props.signOut} />
          </div>
        </div>
        <AdminNav />
      </header>
      <main className="flex-1 py-8">{props.children}</main>
    </div>
  );
}

/**
 * What a signed-in account without `isAdmin` sees on every admin page.
 *
 * @internal Exported for tests.
 */
export function NotAdminView(props: { email: string; signOut: SignOutControl }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-5 py-16">
      <h1 className="font-display text-5xl uppercase">{m.admin_not_admin_title()}</h1>
      <p className="text-lg">{m.admin_not_admin_body({ email: props.email })}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link className="font-semibold text-primary underline underline-offset-4" to="/">
          {m.admin_view_site()}
        </Link>
        <SignOutButton {...props.signOut} />
      </div>
    </main>
  );
}
