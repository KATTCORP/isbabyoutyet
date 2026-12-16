/**
 * The manage app's building blocks: page headers, panels, fill bars, kind
 * badges and empty states. Pure presentation; copy comes in as props or
 * from the catalog.
 */
import type { OfferingKind } from "@marvetta/backend/convex/validators";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";

/** A screen's title block: small eyebrow, big serif title, a line of context, actions on the right. */
export function PageHeader(props: {
  actions: ReactNode;
  description: ReactNode;
  eyebrow: ReactNode;
  title: ReactNode;
}) {
  return (
    <header className="rise-in flex flex-col gap-5 pb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5">
        {props.eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {props.eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-[2.1rem] leading-[1.05] font-semibold tracking-tight text-balance sm:text-[2.6rem]">
          {props.title}
        </h1>
        {props.description ? (
          <p className="max-w-2xl text-[0.98rem] text-muted-foreground">{props.description}</p>
        ) : null}
      </div>
      {props.actions ? <div className="flex shrink-0 flex-wrap gap-2">{props.actions}</div> : null}
    </header>
  );
}

/** A titled surface for one part of a screen. */
export function Panel(props: {
  action: ReactNode;
  children: ReactNode;
  className: string;
  title: ReactNode;
}) {
  return (
    <section
      className={cn(
        "rise-in flex flex-col rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgb(0_0_0/0.03)]",
        props.className,
      )}
    >
      {props.title || props.action ? (
        <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 className="text-[0.95rem] font-semibold tracking-tight">{props.title}</h2>
          {props.action}
        </header>
      ) : null}
      {props.children}
    </section>
  );
}

/** How full a session is: a bar in the studio's accent, solid when full. */
export function FillBar(props: { booked: number; capacity: number; className: string }) {
  const share = props.capacity === 0 ? 0 : Math.min(1, props.booked / props.capacity);
  const full = props.booked >= props.capacity;
  return (
    <span
      aria-label={m.fill_label({ booked: props.booked, capacity: props.capacity })}
      className={cn("relative block h-1.5 overflow-hidden rounded-full bg-muted", props.className)}
      role="img"
    >
      <span
        className={cn(
          "fill-in absolute inset-y-0 left-0 rounded-full",
          full ? "bg-studio" : "bg-studio/75",
        )}
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

const kindLabels = {
  class: m.kind_class,
  course: m.kind_course,
  pt: m.kind_pt,
} satisfies Record<OfferingKind, () => string>;

const kindDots = {
  class: "bg-sky-500",
  course: "bg-violet-500",
  pt: "bg-amber-500",
} satisfies Record<OfferingKind, string>;

/** Class, course or PT, as a quiet label with a coloured dot. */
export function KindBadge(props: { kind: OfferingKind }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <span className={cn("size-1.5 rounded-full", kindDots[props.kind])} />
      {kindLabels[props.kind]()}
    </span>
  );
}

/** The kind's name, for headings and filters. */
export function kindLabel(kind: OfferingKind): string {
  return kindLabels[kind]();
}

/** A friendly blank: what's missing and the one thing to do about it. */
export function EmptyState(props: {
  action: ReactNode;
  description: ReactNode;
  icon: LucideIcon;
  title: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-studio-soft text-studio-ink">
        <props.icon className="size-5" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="font-display text-lg font-semibold">{props.title}</p>
        <p className="text-sm text-muted-foreground">{props.description}</p>
      </div>
      {props.action}
    </div>
  );
}
