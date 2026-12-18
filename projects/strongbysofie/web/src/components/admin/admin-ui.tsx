import type { BookingStatus } from "@strongbysofie/backend/src/bookings";
import { Badge } from "@workspace/ui/components/badge";
import type { ComponentProps, ReactNode } from "react";

import { bookingStatusLabel } from "@/lib/admin-bookings";

/** The small pieces the admin's pages share. */

/** A page's heading, a line on what the page is for, and its main actions. */
export function PageHeader(props: { actions: ReactNode; intro: string | null; title: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <h1 className="font-display text-4xl uppercase sm:text-5xl">{props.title}</h1>
        {props.intro === null ? null : (
          <p className="max-w-2xl text-muted-foreground">{props.intro}</p>
        )}
      </div>
      {props.actions === null ? null : (
        <div className="flex flex-wrap items-center gap-2">{props.actions}</div>
      )}
    </div>
  );
}

/**
 * What a section shows before it has anything: what it is for, and what to
 * do next. A new site starts with every section empty, so this is the first
 * thing Sofie sees.
 */
export function EmptyState(props: { body: string; children: ReactNode; title: string }) {
  return (
    <div
      className="space-y-3 rounded-lg border border-dashed border-border p-6 sm:p-8"
      data-empty-state=""
    >
      <h2 className="font-display text-2xl uppercase">{props.title}</h2>
      <p className="max-w-2xl text-muted-foreground">{props.body}</p>
      {props.children === null ? null : (
        <div className="flex flex-wrap items-center gap-3 pt-2">{props.children}</div>
      )}
    </div>
  );
}

/** A plain text link inside admin copy. */
export const TEXT_LINK = "font-semibold text-primary underline underline-offset-4";

const statusVariants = {
  cancelled: "outline",
  invoiced: "secondary",
  paid: "default",
  paying: "secondary",
  unpaid: "outline",
} as const satisfies Record<BookingStatus, ComponentProps<typeof Badge>["variant"]>;

/** Where a booking stands: paying, unpaid, paid, cancelled, or invoiced (legacy). */
export function BookingStatusBadge(props: { status: BookingStatus }) {
  return <Badge variant={statusVariants[props.status]}>{bookingStatusLabel(props.status)}</Badge>;
}

/** One labelled value in a list of a booking's or a course's facts. */
export function Fact(props: { children: ReactNode; label: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-[0.15em] text-accent uppercase">
        {props.label}
      </dt>
      <dd className="mt-1 break-words">{props.children}</dd>
    </div>
  );
}
