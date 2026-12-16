import { Link } from "@tanstack/react-router";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import {
  ArrowUpRightIcon,
  CalendarDaysIcon,
  CheckIcon,
  ChevronsUpDownIcon,
  LayersIcon,
  LogOutIcon,
  PlusIcon,
  Settings2Icon,
  SunMediumIcon,
  UsersIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { initials } from "@/lib/format";
import { studioPageAddress, studioPagePath } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A studio in the switcher. */
export type ShellStudio = Pick<Doc<"studios">, "_id" | "accent" | "bookingState" | "name"> & {
  slug: string;
};

type NavKey = "overview" | "schedule" | "offerings" | "clients" | "settings";

const NAV: ReadonlyArray<{
  icon: LucideIcon;
  key: NavKey;
  label: () => string;
  to:
    | "/studio/$studioId"
    | "/studio/$studioId/schedule"
    | "/studio/$studioId/offerings"
    | "/studio/$studioId/clients"
    | "/studio/$studioId/settings";
}> = [
  { icon: SunMediumIcon, key: "overview", label: m.nav_overview, to: "/studio/$studioId" },
  {
    icon: CalendarDaysIcon,
    key: "schedule",
    label: m.nav_schedule,
    to: "/studio/$studioId/schedule",
  },
  { icon: LayersIcon, key: "offerings", label: m.nav_offerings, to: "/studio/$studioId/offerings" },
  { icon: UsersIcon, key: "clients", label: m.nav_clients, to: "/studio/$studioId/clients" },
  {
    icon: Settings2Icon,
    key: "settings",
    label: m.nav_settings,
    to: "/studio/$studioId/settings",
  },
];

export type StudioShellProps = {
  children: ReactNode;
  coach: { email: string; name: string };
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onSignOut: () => void;
  signingOut: boolean;
  studio: ShellStudio;
  studios: Array<ShellStudio>;
};

/**
 * The signed-in coach's frame around every studio screen: a sidebar on
 * desktop (studio switcher, navigation, the public page, the account), and
 * on a phone a top bar plus a thumb-reach tab bar. The studio's accent
 * colours the mark, the active item and everything inside that reads
 * `--studio-accent`.
 *
 * @internal
 */
export function StudioShellView(props: StudioShellProps) {
  return (
    <div
      className="manage-surface min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]"
      data-accent={props.studio.accent}
    >
      <div className="hidden border-r border-border/70 bg-card/60 lg:block">
        <aside className="sticky top-0 flex h-dvh flex-col gap-6 px-4 py-5">
          <StudioSwitcher studio={props.studio} studios={props.studios} variant="sidebar" />
          <nav aria-label={m.shell_nav_label()} className="flex flex-col gap-0.5">
            {NAV.map((item) => (
              <Link
                activeOptions={{ exact: item.key === "overview" }}
                className="group flex h-9 items-center gap-3 rounded-lg px-3 text-[0.94rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-studio-soft data-[status=active]:text-studio-ink"
                key={item.key}
                params={{ studioId: props.studio._id }}
                to={item.to}
              >
                <item.icon className="size-[1.1rem] shrink-0 opacity-80 group-data-[status=active]:opacity-100" />
                {item.label()}
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-3">
            <PublicPageCard slug={props.studio.slug} />
            <AccountMenu
              coach={props.coach}
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
              onSignOut={props.onSignOut}
              signingOut={props.signingOut}
              variant="sidebar"
            />
          </div>
        </aside>
      </div>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur-md lg:hidden">
          <StudioSwitcher studio={props.studio} studios={props.studios} variant="bar" />
          <AccountMenu
            coach={props.coach}
            locale={props.locale}
            onLocaleChange={props.onLocaleChange}
            onSignOut={props.onSignOut}
            signingOut={props.signingOut}
            variant="bar"
          />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-8 sm:pt-10 lg:pb-16">
          {props.children}
        </main>
        <nav
          aria-label={m.shell_nav_label()}
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border/70 bg-background/90 px-1 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
        >
          {NAV.map((item) => (
            <Link
              activeOptions={{ exact: item.key === "overview" }}
              className="group flex flex-col items-center gap-0.5 rounded-lg py-1 text-[0.7rem] font-medium text-muted-foreground data-[status=active]:text-studio-ink"
              key={item.key}
              params={{ studioId: props.studio._id }}
              to={item.to}
            >
              <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-data-[status=active]:bg-studio-soft">
                <item.icon className="size-5" />
              </span>
              {item.label()}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

/** The studio's mark: its initials on its accent. */
function StudioMark(props: { className: string; name: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[28%] bg-studio font-display font-semibold text-studio-contrast shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]",
        props.className,
      )}
    >
      {initials(props.name)}
    </span>
  );
}

function StudioSwitcher(props: {
  studio: ShellStudio;
  studios: Array<ShellStudio>;
  variant: "bar" | "sidebar";
}) {
  const sidebar = props.variant === "sidebar";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={m.shell_switch_studio()}
        className={cn(
          "flex min-w-0 items-center gap-2.5 rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
          sidebar ? "w-full p-1.5 transition-colors hover:bg-muted" : "-ml-1 p-1",
        )}
      >
        <StudioMark
          className={sidebar ? "size-10 text-base" : "size-8 text-sm"}
          name={props.studio.name}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn("truncate font-semibold", sidebar ? "text-[0.95rem]" : "text-sm")}>
            {props.studio.name}
          </span>
          {props.studio.bookingState === "paused" ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-amber-500" />
              {m.shell_booking_paused()}
            </span>
          ) : sidebar ? (
            <span className="truncate text-xs text-muted-foreground">
              {studioPageAddress(props.studio.slug)}
            </span>
          ) : null}
        </span>
        <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{m.shell_your_studios()}</DropdownMenuLabel>
          {props.studios.map((studio) => (
            <DropdownMenuItem
              key={studio._id}
              render={<Link params={{ studioId: studio._id }} to="/studio/$studioId" />}
            >
              <span className="contents" data-accent={studio.accent}>
                <StudioMark className="size-6 text-[0.6rem]" name={studio.name} />
              </span>
              <span className="flex-1 truncate">{studio.name}</span>
              {studio._id === props.studio._id ? <CheckIcon /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link to="/studio/new" />}>
          <PlusIcon />
          {m.shell_new_studio()}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PublicPageCard(props: { slug: string }) {
  return (
    <a
      className="group flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-3 py-2.5 transition-colors hover:border-studio/50"
      href={studioPagePath(props.slug)}
      rel="noreferrer"
      target="_blank"
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-medium text-muted-foreground">{m.shell_public_page()}</span>
        <span className="truncate text-sm font-medium">{studioPageAddress(props.slug)}</span>
      </span>
      <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-studio" />
    </a>
  );
}

type AccountMenuProps = Pick<
  StudioShellProps,
  "coach" | "locale" | "onLocaleChange" | "onSignOut" | "signingOut"
> & { variant: "bar" | "sidebar" };

function AccountMenu(props: AccountMenuProps) {
  const sidebar = props.variant === "sidebar";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={m.shell_account()}
        className={cn(
          "flex min-w-0 items-center gap-2.5 rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
          sidebar ? "w-full p-1.5 transition-colors hover:bg-muted" : "p-0.5",
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
          {props.signingOut ? <Spinner className="size-4" /> : initials(props.coach.name)}
        </span>
        {sidebar ? (
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{props.coach.name}</span>
            <span className="truncate text-xs text-muted-foreground">{props.coach.email}</span>
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60" side={sidebar ? "top" : "bottom"}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col">
            <span className="text-sm font-medium text-foreground">{props.coach.name}</span>
            <span className="truncate">{props.coach.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{m.language()}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(value) => {
              props.onLocaleChange(value === "sv" ? "sv" : "en-GB");
            }}
            value={props.locale}
          >
            <DropdownMenuRadioItem value="en-GB">{m.locale_en_gb()}</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="sv">{m.locale_sv()}</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={props.signingOut} onClick={props.onSignOut}>
          <LogOutIcon />
          {m.sign_out_button()}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
