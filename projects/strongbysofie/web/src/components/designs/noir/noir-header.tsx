import { NoirLogo } from "@/components/designs/noir/noir-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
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

function anchorHref(id: string) {
  return `#${id}`;
}

type NoirHeaderProps = {
  /**
   * The page lists courses under `#courses`: the nav names them and "Boka nu"
   * leads there. Without them, "Boka nu" leads to how to reach Sofie.
   */
  readonly hasCourses: boolean;
};

/**
 * The home page's sections in wide capitals, a blush "Boka nu" and the
 * language, laid over the first screen. There is one logo up there at a
 * time: the first screen's big one. Where the browser can tie an animation
 * to scrolling (and motion is welcome), the header stays at the top and its
 * own copy of that logo, laid exactly over it, shrinks into the bar as the
 * page scrolls (`noir.css`); elsewhere the copy is never shown and the
 * header scrolls away with the first screen.
 */
export function NoirHeader(props: NoirHeaderProps) {
  const items = props.hasCourses ? [COURSES, ...navItems] : navItems;
  return (
    <header className="noir-header">
      <div className="noir-header__bar mx-auto flex max-w-[76rem] items-center justify-end gap-4 px-5 py-2 sm:px-8 lg:justify-between lg:px-10 lg:py-3">
        {/* The first screen's logo stays the one read out; this copy is only drawn. */}
        <span aria-hidden="true" className="noir-header__logo">
          <NoirLogo className="block w-full" />
        </span>
        <nav aria-label={m.design_noir_nav_label()} className="max-lg:hidden">
          <ul className="noir-caps flex gap-8 text-[0.75rem]">
            {items.map((item) => (
              <li key={item.id}>
                <a
                  className="inline-flex min-h-11 items-center underline-offset-8 hover:underline"
                  href={anchorHref(item.id)}
                >
                  {item.label()}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <span className="max-sm:hidden">
            <a className="noir-button" href={anchorHref(props.hasCourses ? COURSES.id : "contact")}>
              {m.design_noir_book_now()}
            </a>
          </span>
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
