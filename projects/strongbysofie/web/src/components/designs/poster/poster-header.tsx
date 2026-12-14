import { LocaleSwitcher } from "@/components/locale-switcher";
import { focusRing } from "@/components/designs/poster/poster-ui";
import { m } from "@/paraglide/messages";

const navLinks = [
  { href: "#courses", label: m.nav_courses },
  { href: "#training", label: m.nav_training },
  { href: "#about", label: m.nav_about },
  { href: "#faq", label: m.nav_faq },
  { href: "#contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<{ href: string; label: () => string }>;

/** Sticky billing strip: wordmark, anchors, language, back to all designs. */
export function PosterHeader() {
  return (
    <header className="sticky top-0 z-40 bg-(--p-ink)/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-4 pt-2 sm:px-6 lg:flex-nowrap lg:pb-2">
        <a
          className={`rounded-sm font-display text-2xl leading-none uppercase sm:text-3xl ${focusRing}`}
          href="#top"
        >
          <span className="poster-print-red">{m.app_name()}</span>
        </a>
        <div className="ml-auto flex items-center gap-1 lg:order-last lg:ml-2">
          <a
            className={`rounded-sm px-2 py-2 text-xs font-semibold tracking-wide text-(--p-bone)/75 uppercase underline-offset-4 hover:text-(--p-bone) hover:underline ${focusRing}`}
            href="/designs"
          >
            {m.designs_title()}
          </a>
          <LocaleSwitcher />
        </div>
        <nav className="-mx-4 w-[calc(100%+2rem)] sm:-mx-6 sm:w-[calc(100%+3rem)] lg:mx-0 lg:ml-auto lg:w-auto">
          <ul className="flex gap-1 overflow-x-auto px-2 py-1 [scrollbar-width:none] sm:px-4 lg:p-0">
            {navLinks.map((link) => (
              <li className="flex-none" key={link.href}>
                <a
                  className={`poster-slab block rounded-sm px-3 py-2 text-[0.7rem] uppercase transition-colors hover:bg-(--p-red) lg:text-xs ${focusRing}`}
                  href={link.href}
                >
                  {link.label()}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div aria-hidden="true" className="poster-stripes h-1.5" />
    </header>
  );
}
