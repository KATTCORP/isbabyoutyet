import { Link } from "@tanstack/react-router";
import { ModeToggle } from "@workspace/ui-patterns/mode-toggle";
import { Button } from "@workspace/ui/components/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet";
import { cn } from "@workspace/ui/lib/utils";
import { MenuIcon, XIcon } from "lucide-react";
import { useRef } from "react";
import type { ComponentProps } from "react";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { BUTTON, CAPS, HEADING, Logo, SITE_PAGE } from "@/components/site-ui";
import { m } from "@/paraglide/messages";

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const COURSES: NavItem = { id: "courses", label: m.nav_courses };

/** The menu's first link: the home page's first screen (`#top`), or the home page from elsewhere. */
const HOME: NavItem = { id: "top", label: m.nav_home };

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

/** The menu's open and close buttons: a 44px target with a bold icon. */
const ICON_BUTTON = "size-11 touch-manipulation [&_svg:not([class*='size-'])]:size-6";

const LOGO = "block w-full drop-shadow-[0_2px_10px_rgb(32_19_17/0.45)]";

const NAV_LINK = "inline-flex min-h-11 items-center underline-offset-8 hover:underline";

/** The menu's sections: big condensed capitals between rules, on a blush strip when pointed at or pressed. */
const MENU_LINK = cn(
  HEADING,
  "-mx-2 flex min-h-13 items-center px-2 text-[2rem] [-webkit-tap-highlight-color:transparent] hover:bg-blush active:bg-blush",
);

/** How long after the one above it each of the menu's links lands. */
const MENU_STAGGER_MS = 20;

type MenuActions = NonNullable<NonNullable<ComponentProps<typeof Sheet>["actionsRef"]>["current"]>;

type SectionLinkProps = {
  readonly children: string;
  readonly className: string;
  readonly home: boolean;
  /** The home page section's id. */
  readonly id: string;
  /** Called as it is followed, e.g. to close the menu it is in. */
  readonly onClick: (() => void) | undefined;
};

/** A jump to a section of the home page: on the page itself, or to the home page from elsewhere. */
function SectionLink(props: SectionLinkProps) {
  return props.home ? (
    <a className={props.className} href={`#${props.id}`} onClick={props.onClick}>
      {props.children}
    </a>
  ) : (
    <Link
      className={props.className}
      // The top of the home page is the home page itself.
      hash={props.id === HOME.id ? undefined : props.id}
      onClick={props.onClick}
      to="/"
    >
      {props.children}
    </Link>
  );
}

/**
 * The header of every public page: the logo at the bar's left end, the home
 * page's sections in wide capitals, a blush "Boka nu", light, dark or the device's
 * (the shared `ModeToggle`) and the language. Below `lg`, where the sections
 * and (below `sm`) "Boka nu" don't fit, a menu button at the bar's right end
 * opens them, after a "Hem" to the top, in a card that drops from the top; picking one closes it. Its size, colours and the logo's
 * place come from one set of values in `site-header.css`, which the home
 * page's docking logo ends on, so the bar looks the same on every page.
 */
export function SiteHeader(props: SiteHeaderProps) {
  const items = props.hasCourses ? [COURSES, ...navItems] : navItems;
  const menuItems = [HOME, ...items];
  const bookId = props.hasCourses ? COURSES.id : "contact";
  const menu = useRef<MenuActions>(null);
  // Closed by a section picked, the focus stays where the jump put it rather than going back to
  // the button: on browsers without `focus({ preventScroll })` that would scroll back to the top.
  const returnFocus = useRef(true);
  const closeMenu = () => {
    returnFocus.current = false;
    menu.current?.close();
  };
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
                <SectionLink
                  className={NAV_LINK}
                  home={props.home}
                  id={item.id}
                  onClick={undefined}
                >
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
              id={bookId}
              onClick={undefined}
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
          {/*
            Focus is kept in the menu, but the page isn't locked: a section
            picked is a jump on the page, which a lock would undo as it lets go.
          */}
          <Sheet
            actionsRef={menu}
            modal="trap-focus"
            onOpenChange={(open) => {
              if (open) {
                returnFocus.current = true;
              }
            }}
          >
            <SheetTrigger
              render={
                <Button
                  className={cn(
                    ICON_BUTTON,
                    // Lifted off the bright clip like `ModeToggle`'s icon.
                    "lg:hidden [&_svg]:drop-shadow-[0_1px_6px_rgb(32_19_17/0.55)]",
                  )}
                  size="icon"
                  variant="ghost"
                />
              }
            >
              <MenuIcon aria-hidden="true" strokeWidth={2.25} />
              <span className="sr-only">{m.nav_menu()}</span>
            </SheetTrigger>
            <SheetContent
              className={cn(
                SITE_PAGE,
                // A cream card with an ink edge and a hard blush shadow (written out: in the dark theme
                // the card's `--color-blush` is a dusky rose), dropped from the burger:
                // as tall as what's in it, scrolling where a short screen can't fit it.
                // Its motion and the blurred backdrop are `.site-menu` in `site-header.css`.
                "site-menu surface-cream gap-0 overflow-y-auto overscroll-contain border-2 border-ink px-[calc(var(--header-pad-x)-0.625rem)] pb-5 shadow-[0.3125rem_0.3125rem_0_#ecd2c2] data-[side=top]:inset-x-2 data-[side=top]:top-2 data-[side=top]:max-h-[calc(100dvh-1.5rem)] data-[side=top]:border-2 sm:data-[side=top]:left-auto sm:data-[side=top]:w-[24rem]",
              )}
              finalFocus={() => returnFocus.current}
              showCloseButton={false}
              side="top"
            >
              {/* The close button sits about where the burger is, so the burger seems to turn into it. */}
              <div className="flex h-[var(--header-row)] shrink-0 items-center justify-between">
                <SheetTitle className={cn(CAPS, "text-muted-foreground")}>
                  {m.nav_menu()}
                </SheetTitle>
                <SheetClose
                  render={
                    <Button className={cn(ICON_BUTTON, "-mr-1.5")} size="icon" variant="ghost" />
                  }
                >
                  <XIcon aria-hidden="true" strokeWidth={2.25} />
                  <span className="sr-only">{m.nav_menu_close()}</span>
                </SheetClose>
              </div>
              <nav aria-label={m.nav_label()} className="mt-1 mb-5">
                <ul className="border-t-[3px] border-ink">
                  {menuItems.map((item, index) => (
                    // Each one lands a beat after the one above it.
                    <li
                      className="site-menu-item border-b border-border"
                      key={item.id}
                      style={{ transitionDelay: `${index * MENU_STAGGER_MS}ms` }}
                    >
                      <SectionLink
                        className={MENU_LINK}
                        home={props.home}
                        id={item.id}
                        onClick={closeMenu}
                      >
                        {item.label()}
                      </SectionLink>
                    </li>
                  ))}
                </ul>
              </nav>
              <div
                className="site-menu-item"
                style={{ transitionDelay: `${menuItems.length * MENU_STAGGER_MS}ms` }}
              >
                <SectionLink
                  className={cn(BUTTON, "w-full")}
                  home={props.home}
                  id={bookId}
                  onClick={closeMenu}
                >
                  {m.home_book_now()}
                </SectionLink>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
