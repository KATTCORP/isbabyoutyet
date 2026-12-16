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

/**
 * The frame of every admin page: wordmark, a link back to the site, the
 * signed-in email, language and sign-out.
 */
export function AdminShell(props: { children: ReactNode; email: string; signOut: SignOutControl }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4">
        <div className="flex items-center gap-4">
          <Link className="flex items-center gap-3" to="/admin">
            <NoirLogo className="w-24" />
            <span className="font-display text-2xl uppercase">{m.admin_title()}</span>
          </Link>
          <Link className="text-sm text-muted-foreground underline-offset-4 hover:underline" to="/">
            {m.admin_view_site()}
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-muted-foreground sm:inline">{props.email}</span>
          <LocaleSwitcher />
          <SignOutButton {...props.signOut} />
        </div>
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
