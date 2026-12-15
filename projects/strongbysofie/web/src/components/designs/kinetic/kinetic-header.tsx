import { Link } from "@tanstack/react-router";

import { anchorHref, ROUND_IDS, TOP_ID } from "@/components/designs/kinetic/kinetic-links";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";

type NavItem = {
  readonly href: string;
  readonly label: () => string;
};

/** Rounds in page order; the last one is the final bell. */
const NAV_ITEMS = [
  { href: anchorHref(ROUND_IDS.training), label: m.nav_training },
  { href: anchorHref(ROUND_IDS.babies), label: m.design_kinetic_round_babies },
  { href: anchorHref(ROUND_IDS.courses), label: m.nav_courses },
  { href: anchorHref(ROUND_IDS.venue), label: m.design_kinetic_round_venue },
  { href: anchorHref(ROUND_IDS.about), label: m.nav_about },
  { href: anchorHref(ROUND_IDS.faq), label: m.nav_faq },
  { href: anchorHref(ROUND_IDS.contact), label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

/**
 * Wordmark with a little kitchen timer, the rounds as numbered links, and the
 * tools. It scrolls away on phones (the round pill is the only sticky thing
 * there) and sticks as one slim row on wide screens.
 */
export function KineticHeader() {
  return (
    <header className="kt-header">
      <div className="kt-header__bar">
        <a className="kt-wordmark" href={anchorHref(TOP_ID)}>
          <span aria-hidden="true" className="kt-wordmark__dial" />
          <span>{m.app_name()}</span>
        </a>
        <nav aria-label={m.design_kinetic_nav_label()} className="kt-nav">
          <ol className="kt-nav__list">
            {NAV_ITEMS.map((item) => (
              <li className="kt-nav__item" key={item.href}>
                <a className="kt-nav__link" href={item.href}>
                  {item.label()}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="kt-header__tools">
          <Link className="kt-back" to="/designs">
            {m.design_kinetic_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
