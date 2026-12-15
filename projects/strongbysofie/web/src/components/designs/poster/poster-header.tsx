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

/**
 * The masthead of the bill: wordmark, anchors, language, back to all designs.
 * It scrolls away on phones (two rows would eat the screen) and sticks on desktop.
 */
export function PosterHeader() {
  return (
    <header className="poster-grain z-40 border-b-[3px] border-double border-(--p-ink) bg-(--p-paper) lg:sticky lg:top-0">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-4 pt-1 sm:px-6 lg:flex-nowrap lg:py-1">
        <a
          className={`rounded-sm py-2 font-display text-[1.7rem] leading-none uppercase sm:text-3xl ${focusRing}`}
          href="#top"
        >
          <span className="poster-print">{m.app_name()}</span>
        </a>
        <div className="ml-auto flex items-center gap-1 lg:order-last lg:ml-2">
          <a
            className={`rounded-sm px-2 py-3.5 text-xs font-bold tracking-wide text-(--p-muted) uppercase underline-offset-4 hover:text-(--p-ink) hover:underline ${focusRing}`}
            href="/designs"
          >
            {m.designs_title()}
          </a>
          <LocaleSwitcher />
        </div>
        <nav className="-mx-4 w-[calc(100%+2rem)] sm:-mx-6 sm:w-[calc(100%+3rem)] lg:mx-0 lg:ml-auto lg:w-auto">
          <ul className="flex gap-1 overflow-x-auto px-2 [scrollbar-width:none] sm:px-4 lg:p-0">
            {navLinks.map((link) => (
              <li className="flex-none" key={link.href}>
                <a
                  className={`poster-slab block rounded-sm px-2.5 py-3 text-[0.8125rem] uppercase transition-colors hover:bg-(--p-gold) ${focusRing}`}
                  href={link.href}
                >
                  {link.label()}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
