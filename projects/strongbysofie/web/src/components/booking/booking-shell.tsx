import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { cn } from "@workspace/ui/lib/utils";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { SiteFooter } from "@/components/site-footer";
import { Logo, SITE_PAGE } from "@/components/site-ui";
import { m } from "@/paraglide/messages";

/** The booking pages' frame: black above and below, as on the home page, and a paper page between. */
export function BookingShell(props: { children: ReactNode }) {
  return (
    <div className={cn(SITE_PAGE, "min-h-dvh overflow-x-clip")}>
      <header className="mx-auto flex max-w-[76rem] items-center justify-between gap-4 px-5 py-2 sm:px-8 lg:px-10 lg:py-3">
        <Link aria-label={m.book_home_label()} className="flex min-h-11 items-center" to="/">
          <Logo className="w-[6.5rem] lg:w-[9rem]" />
        </Link>
        <LocaleSwitcher />
      </header>
      <main className="surface-paper">
        <div className="mx-auto max-w-[40rem] px-5 pt-8 pb-16 sm:px-8 sm:pt-14 sm:pb-24">
          {props.children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
