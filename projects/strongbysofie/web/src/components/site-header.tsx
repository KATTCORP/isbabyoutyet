import { Link } from "@tanstack/react-router";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";
import { cn } from "@workspace/ui/lib/utils";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { BUTTON, CAPS, Logo } from "@/components/site-ui";
import { m } from "@/paraglide/messages";

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const COURSES: NavItem = { id: "courses", label: m.nav_courses };

const navItems = [
  { id: "training", label: m.nav_training },
  { id: "about", label: m.nav_about },
  { id: "faq", label: m.nav_faq },
  { id: "contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

type SiteHeaderProps = {
  /**
   * The home page lists courses under `#courses`: the nav names them and
   * "Boka nu" leads there. Without them, "Boka nu" leads to how to reach
   * Sofie. The other pages pass `true`: they are about a course.
   */
  readonly hasCourses: boolean;
  /**
   * The home page: laid over the first screen, its sections as `#anchor`s,
   * and its logo a drawn copy of the first screen's that docks into the bar
   * as you scroll. Elsewhere the header is the docked one from the start,
   * its logo and sections links to the home page.
   */
  readonly home: boolean;
};

const LOGO = "block w-full drop-shadow-[0_2px_10px_rgb(32_19_17/0.45)]";

const NAV_LINK = "inline-flex min-h-11 items-center underline-offset-8 hover:underline";

type SectionLinkProps = {
  readonly children: string;
  readonly className: string;
  readonly home: boolean;
  /** The home page section's id. */
  readonly id: string;
};

/** A jump to a section of the home page: on the page itself, or to the home page from elsewhere. */
function SectionLink(props: SectionLinkProps) {
  return props.home ? (
    <a className={props.className} href={`#${props.id}`}>
      {props.children}
    </a>
  ) : (
    <Link className={props.className} hash={props.id} to="/">
      {props.children}
    </Link>
  );
}

/**
 * The header of every public page: the logo at the bar's left end, the home
 * page's sections in wide capitals, a blush "Boka nu", light, dark or the device's
 * (the shared `ModeToggle`) and the language. Its size, colours and the logo's
 * place come from one set of values in `site-header.css`, which the home
 * page's docking logo ends on, so the bar looks the same on every page.
 */
export function SiteHeader(props: SiteHeaderProps) {
  const items = props.hasCourses ? [COURSES, ...navItems] : navItems;
  return (
    // The home clip is bright: the shade behind the bar does the work, the text shadow lifts the words a little more.
    <header
      className={cn(
        "site-header text-shadow-[0_1px_8px_rgb(32_19_17/0.55)]",
        props.home && "site-header-home",
      )}
    >
      <div className="site-header-bar mx-auto flex max-w-[76rem] items-center justify-end gap-4 lg:justify-between">
        {props.home ? (
          // The first screen's logo stays the one read out; this copy is only drawn.
          <span aria-hidden="true" className="site-header-logo">
            <Logo className={LOGO} />
          </span>
        ) : (
          <Link aria-label={m.book_home_label()} className="site-header-logo" to="/">
            <Logo className={LOGO} />
          </Link>
        )}
        <nav aria-label={m.nav_label()} className="site-header-nav max-lg:hidden">
          <ul className={cn(CAPS, "flex gap-8")}>
            {items.map((item) => (
              <li key={item.id}>
                <SectionLink className={NAV_LINK} home={props.home} id={item.id}>
                  {item.label()}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <span className="max-sm:hidden">
            <SectionLink
              className={cn(BUTTON, "text-shadow-none")}
              home={props.home}
              id={props.hasCourses ? COURSES.id : "contact"}
            >
              {m.home_book_now()}
            </SectionLink>
          </span>
          <ModeToggle
            className="size-10 touch-manipulation sm:size-9 [&_svg]:drop-shadow-[0_1px_6px_rgb(32_19_17/0.55)]"
            labels={{
              dark: m.theme_dark(),
              light: m.theme_light(),
              system: m.theme_system(),
              toggle: m.theme_menu_label(),
            }}
          />
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
