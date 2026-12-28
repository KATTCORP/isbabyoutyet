import type { ReactNode } from "react";

import { cn } from "@workspace/ui/lib/utils";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_PAGE } from "@/components/site-ui";

/** The booking pages' frame: the site's header and foot, black as on the home page, and a paper page between. */
export function BookingShell(props: {
  children: ReactNode;
  /**
   * Keep room under the foot for a toast that can't be closed
   * (`useUndeliveredToast`), so the page's end can be scrolled clear of it.
   * Kept whether or not the toast is up, so nothing moves when it comes.
   */
  toastRoom: boolean;
}) {
  return (
    <div
      className={cn(SITE_PAGE, "min-h-dvh overflow-x-clip", props.toastRoom && "pb-36 sm:pb-28")}
    >
      <SiteHeader hasCourses home={false} />
      <main className="surface-paper">
        <div className="mx-auto max-w-[40rem] px-5 pt-8 pb-16 sm:px-8 sm:pt-14 sm:pb-24">
          {props.children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
