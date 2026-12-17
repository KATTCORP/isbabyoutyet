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

function anchorHref(id: string) {
  return `#${id}`;
}

type HomeHeaderProps = {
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
 * page scrolls (`styles/app.css`); elsewhere the copy is never shown and the
 * header scrolls away with the first screen.
 */
export function HomeHeader(props: HomeHeaderProps) {
  const items = props.hasCourses ? [COURSES, ...navItems] : navItems;
  return (
    // The clip is bright: the shade behind the bar does the work, the text shadow lifts the words a little more.
    <header className="site-header absolute inset-x-0 top-0 z-10 text-shadow-[0_1px_8px_rgb(32_19_17/0.55)]">
      <div className="relative mx-auto flex max-w-[76rem] items-center justify-end gap-4 px-5 py-2 sm:px-8 lg:justify-between lg:px-10 lg:py-3">
        {/* The first screen's logo stays the one read out; this copy is only drawn. */}
        <span aria-hidden="true" className="site-header-logo hidden">
          <Logo className="block w-full drop-shadow-[0_2px_10px_rgb(32_19_17/0.45)]" />
        </span>
        <nav aria-label={m.nav_label()} className="site-header-nav max-lg:hidden">
          <ul className={cn(CAPS, "flex gap-8")}>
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
            <a
              className={cn(BUTTON, "text-shadow-none")}
              href={anchorHref(props.hasCourses ? COURSES.id : "contact")}
            >
              {m.home_book_now()}
            </a>
          </span>
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
