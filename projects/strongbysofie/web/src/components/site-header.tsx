import { Link } from "@tanstack/react-router";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border/60 bg-background pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6">
        <Link className="font-display text-xl uppercase tracking-tight sm:text-2xl" to="/">
          {m.app_name()}
        </Link>
        <LocaleSwitcher />
      </div>
    </header>
  );
}
