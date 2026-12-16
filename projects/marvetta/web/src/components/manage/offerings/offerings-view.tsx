import { Link } from "@tanstack/react-router";
import type { Doc, Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { OfferingKind } from "@marvetta/backend/convex/validators";
import { buttonVariants } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "cn";
import {
  ArchiveIcon,
  CalendarRangeIcon,
  ChevronDownIcon,
  ClockIcon,
  LanguagesIcon,
  PlusIcon,
  RepeatIcon,
  UserRoundIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  levelLabel,
  missingLanguage,
  priceLabel,
  weeklyRuleLabel,
} from "@/components/manage/offerings/offering-text";
import { EmptyState, PageHeader } from "@/components/manage/ui";
import { formatDay, formatTime, localized } from "@/lib/format";
import type { Side } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

/** @internal exported for tests */
export type OfferingRow = { nextStartsAt: number | null; offering: Doc<"offerings"> };

/** Which offerings the list shows: published and drafts, or the archive. */
export type OfferingsShow = "current" | "archived";

const KINDS: ReadonlyArray<{
  blurb: () => string;
  icon: LucideIcon;
  kind: OfferingKind;
  newLabel: () => string;
  title: () => string;
}> = [
  {
    blurb: m.offerings_classes_blurb,
    icon: RepeatIcon,
    kind: "class",
    newLabel: m.offerings_new_class,
    title: m.offerings_classes,
  },
  {
    blurb: m.offerings_courses_blurb,
    icon: CalendarRangeIcon,
    kind: "course",
    newLabel: m.offerings_new_course,
    title: m.offerings_courses,
  },
  {
    blurb: m.offerings_pt_blurb,
    icon: UserRoundIcon,
    kind: "pt",
    newLabel: m.offerings_new_pt,
    title: m.offerings_pt,
  },
];

type OfferingsViewProps = {
  currency: string;
  now: number;
  rows: Array<OfferingRow>;
  show: OfferingsShow;
  /** The studio's languages: a card notes a title missing in one of them. */
  sides: ReadonlyArray<Side>;
  studioId: Id<"studios">;
  timeZone: string;
};

/**
 * The studio's catalogue: classes, courses and PT, each a card with its
 * price, size, length and when it runs, drafts marked, the archive one tab
 * away. A new studio gets a choice of what to create first.
 *
 * @internal
 */
export function OfferingsView(props: OfferingsViewProps) {
  const archived = props.rows.filter((row) => row.offering.status === "archived");
  const current = props.rows.filter((row) => row.offering.status !== "archived");
  const shown = props.show === "archived" ? archived : current;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        actions={<NewOfferingMenu studioId={props.studioId} />}
        description={m.offerings_description()}
        eyebrow={null}
        title={m.offerings_title()}
      />

      {props.rows.length === 0 ? (
        <FirstOffering studioId={props.studioId} />
      ) : (
        <>
          <nav
            aria-label={m.offerings_filter_label()}
            className="-mt-4 flex w-fit gap-1 rounded-xl bg-muted p-1"
          >
            <FilterLink
              count={current.length}
              label={m.offerings_show_current()}
              selected={props.show === "current"}
              show="current"
              studioId={props.studioId}
            />
            <FilterLink
              count={archived.length}
              label={m.offerings_show_archived()}
              selected={props.show === "archived"}
              show="archived"
              studioId={props.studioId}
            />
          </nav>

          {props.show === "archived" && shown.length === 0 ? (
            <EmptyState
              action={null}
              description={m.offerings_archive_empty_description()}
              icon={ArchiveIcon}
              title={m.offerings_archive_empty()}
            />
          ) : null}

          {KINDS.map((kind) => {
            const rows = shown
              .filter((row) => row.offering.kind === kind.kind)
              .toSorted(byStatusThenTitle);
            if (rows.length === 0 && props.show === "archived") {
              return null;
            }
            return (
              <section className="rise-in flex flex-col gap-4" key={kind.kind}>
                <header className="flex items-end justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight">
                      {kind.title()}
                      <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-xs font-semibold text-muted-foreground tabular-nums">
                        {rows.length}
                      </span>
                    </h2>
                    <p className="text-sm text-muted-foreground">{kind.blurb()}</p>
                  </div>
                </header>
                <div className="grid gap-3 md:grid-cols-2">
                  {rows.map((row) => (
                    <OfferingCard
                      currency={props.currency}
                      key={row.offering._id}
                      now={props.now}
                      row={row}
                      sides={props.sides}
                      studioId={props.studioId}
                      timeZone={props.timeZone}
                    />
                  ))}
                  {props.show === "current" ? (
                    <Link
                      className="flex min-h-28 items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-5 py-6 text-sm font-medium text-muted-foreground transition-colors hover:border-studio/50 hover:bg-studio-soft/40 hover:text-studio-ink"
                      params={{ kind: kind.kind, studioId: props.studioId }}
                      resetScroll={false}
                      state={{ overlay: true }}
                      to="/studio/$studioId/offerings/new/$kind"
                    >
                      <PlusIcon className="size-4" />
                      {kind.newLabel()}
                    </Link>
                  ) : null}
                </div>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

const statusOrder = { archived: 2, draft: 1, published: 0 } satisfies Record<
  Doc<"offerings">["status"],
  number
>;

/** Published first, then drafts, each by title. */
function byStatusThenTitle(a: OfferingRow, b: OfferingRow): number {
  return (
    statusOrder[a.offering.status] - statusOrder[b.offering.status] ||
    localized(a.offering.title).localeCompare(localized(b.offering.title))
  );
}

function FilterLink(props: {
  count: number;
  label: string;
  selected: boolean;
  show: OfferingsShow;
  studioId: Id<"studios">;
}) {
  return (
    <Link
      aria-current={props.selected ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
        props.selected
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
      params={{ studioId: props.studioId }}
      search={{ show: props.show }}
      to="/studio/$studioId/offerings"
    >
      {props.label}
      <span className="text-xs text-muted-foreground tabular-nums">{props.count}</span>
    </Link>
  );
}

function NewOfferingMenu(props: { studioId: Id<"studios"> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(buttonVariants({ size: "lg" }), "px-3.5")}>
        <PlusIcon />
        {m.offerings_new()}
        <ChevronDownIcon className="opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {KINDS.map((kind) => (
          <DropdownMenuItem
            key={kind.kind}
            render={
              <Link
                params={{ kind: kind.kind, studioId: props.studioId }}
                resetScroll={false}
                state={{ overlay: true }}
                to="/studio/$studioId/offerings/new/$kind"
              />
            }
          >
            <kind.icon />
            {kind.newLabel()}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const statusStyles = {
  archived: "bg-muted text-muted-foreground",
  draft: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  published: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
} satisfies Record<Doc<"offerings">["status"], string>;

const statusLabels = {
  archived: m.offering_status_archived,
  draft: m.offering_status_draft,
  published: m.offering_status_published,
} satisfies Record<Doc<"offerings">["status"], () => string>;

/** Published, draft or archived, as a small coloured pill. */
export function OfferingStatusPill(props: { status: Doc<"offerings">["status"] }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
        statusStyles[props.status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {statusLabels[props.status]()}
    </span>
  );
}

function whenLabel(props: { now: number; row: OfferingRow; timeZone: string }): string {
  const rule = weeklyRuleLabel(props.row.offering);
  if (rule) {
    return rule;
  }
  const next = props.row.nextStartsAt;
  if (next === null) {
    return m.offering_no_dates();
  }
  const day = formatDay({ at: next, now: props.now, timeZone: props.timeZone });
  const time = formatTime({ at: next, timeZone: props.timeZone });
  return props.row.offering.kind === "course"
    ? m.offering_next_course({ day, time })
    : m.offering_next_slot({ day, time });
}

function OfferingCard(props: {
  currency: string;
  now: number;
  row: OfferingRow;
  sides: ReadonlyArray<Side>;
  studioId: Id<"studios">;
  timeZone: string;
}) {
  const offering = props.row.offering;
  const missing = missingLanguage({ sides: props.sides, title: offering.title });
  const summary = localized(offering.summary);
  return (
    <Link
      className={cn(
        "group flex flex-col gap-4 rounded-2xl border bg-card p-5 transition-all hover:-translate-y-px hover:border-studio/40 hover:shadow-[0_12px_30px_-18px_rgb(60_20_40/0.35)]",
        offering.status === "draft" ? "border-dashed border-border" : "border-border/70",
        offering.status === "archived" && "opacity-75",
      )}
      params={{ offeringId: offering._id, studioId: props.studioId }}
      resetScroll={false}
      state={{ overlay: true }}
      to="/studio/$studioId/offerings/$offeringId"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted-foreground">
          {levelLabel(offering.level)}
        </span>
        <OfferingStatusPill status={offering.status} />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-xl leading-tight font-semibold tracking-tight">
          {localized(offering.title)}
        </h3>
        {summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{summary}</p> : null}
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/60 pt-3 text-sm">
        <div className="col-span-2 flex items-center gap-2 font-medium">
          <dt className="sr-only">{m.offering_when()}</dt>
          <CalendarRangeIcon className="size-4 shrink-0 text-studio" />
          <dd className="truncate">
            {whenLabel({ now: props.now, row: props.row, timeZone: props.timeZone })}
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-xs text-muted-foreground">{m.offering_price()}</dt>
          <dd className="font-semibold tabular-nums">
            {priceLabel({
              currency: props.currency,
              kind: offering.kind,
              priceOre: offering.priceOre,
            })}
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-xs text-muted-foreground">{m.offering_size()}</dt>
          <dd className="flex items-center gap-3 text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="size-3.5" />
              {m.offering_minutes({ minutes: offering.durationMinutes })}
            </span>
            <span className="inline-flex items-center gap-1">
              <UsersRoundIcon className="size-3.5" />
              {offering.capacity}
            </span>
          </dd>
        </div>
      </dl>
      {missing ? (
        <p className="-mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <LanguagesIcon className="size-3.5" />
          {missing === "sv" ? m.offering_missing_sv() : m.offering_missing_en()}
        </p>
      ) : null}
    </Link>
  );
}

function FirstOffering(props: { studioId: Id<"studios"> }) {
  return (
    <section className="rise-in flex flex-col gap-6 rounded-3xl border border-border/70 bg-card px-6 py-10 sm:px-10">
      <div className="flex max-w-xl flex-col gap-2">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          {m.offerings_empty_title()}
        </h2>
        <p className="text-muted-foreground">{m.offerings_empty_description()}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {KINDS.map((kind) => (
          <Link
            className="group flex flex-col gap-3 rounded-2xl border border-border/70 bg-background p-5 transition-all hover:-translate-y-px hover:border-studio/50 hover:shadow-md"
            key={kind.kind}
            params={{ kind: kind.kind, studioId: props.studioId }}
            resetScroll={false}
            state={{ overlay: true }}
            to="/studio/$studioId/offerings/new/$kind"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-studio-soft text-studio-ink">
              <kind.icon className="size-5" />
            </span>
            <span className="font-semibold">{kind.newLabel()}</span>
            <span className="text-sm text-muted-foreground">{kind.blurb()}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
