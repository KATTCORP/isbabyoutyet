import { Logo } from "@/components/site-ui";
import { m } from "@/paraglide/messages";

const SECTION = "mx-auto max-w-[76rem] px-5 sm:px-8 lg:px-10";

/** The foot of the public pages: the logo, and who made the page and took the photos. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div
        className={`${SECTION} flex flex-col items-center gap-6 py-12 text-center md:flex-row md:justify-between md:text-left`}
      >
        <Logo className="w-[13rem]" />
        <div className="space-y-1 text-muted-foreground text-[0.9375rem] md:text-right">
          <p>{m.footer_made_with()}</p>
          <p>{m.photos_note()}</p>
        </div>
      </div>
    </footer>
  );
}
