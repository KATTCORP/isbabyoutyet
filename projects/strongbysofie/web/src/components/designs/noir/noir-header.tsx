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

/** The logo, the page's sections in wide capitals, and a blush "Boka nu". */
export function NoirHeader(props: NoirHeaderProps) {
  const items = props.hasCourses ? [COURSES, ...navItems] : navItems;
  return (
    <header className="mx-auto flex max-w-[76rem] items-center justify-between gap-4 px-5 py-2 sm:px-8 lg:px-10 lg:py-3">
      <a className="flex min-h-11 items-center" href={anchorHref("top")}>
        <NoirLogo className="w-[6.5rem] lg:w-[9rem]" />
      </a>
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
    </header>
  );
}
