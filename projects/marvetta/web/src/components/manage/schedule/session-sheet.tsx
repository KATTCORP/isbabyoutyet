import { Link } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { Doc, Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { StudioLocation } from "@marvetta/backend/convex/validators";
import { spotsLeft } from "@marvetta/backend/src/bookingRules";
import { SheetContent } from "@workspace/ui-patterns/overlays";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@workspace/ui/components/sheet";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import {
  BanIcon,
  CalendarXIcon,
  CheckIcon,
  MapPinIcon,
  MoreHorizontalIcon,
  StickyNoteIcon,
  UserXIcon,
  XCircleIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useRef, useTransition } from "react";

import { FillBar, KindBadge } from "@/components/manage/ui";
import {
  formatLocalDate,
  formatMoney,
  formatRelative,
  formatTime,
  initials,
  localized,
} from "@/lib/format";
import type { OverlayControl } from "@/lib/overlay-nav";
import type { ScheduleSearch } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";

export type SessionDetail = FunctionReturnType<typeof api.schedule.session>;
export type RosterEntry = SessionDetail["roster"][number];
type Order = RosterEntry["order"];

/** What the attendance toggle sends. */
type AttendanceChange = {
  bookingId: Id<"bookings">;
  status: "attended" | "confirmed" | "noShow";
};

const methodLabels = {
  card: m.roster_method_card,
  on_site: m.roster_method_on_site,
  swish: m.roster_method_swish,
} satisfies Record<Order["paymentMethod"], () => string>;

/** A seat that still counts (booked, attended or no-show). */
export function isActive(entry: RosterEntry): boolean {
  return entry.booking.status !== "cancelled";
}

export type SessionSheetProps = {
  /** The studio's accent key; the panel is portalled out of the shell. */
  accent: string;
  /** The nested dialogs' outlet, rendered inside the panel so they stack on it. */
  children: ReactNode;
  detail: SessionDetail;
  /** The studio's own address, for sessions without a location of their own. */
  location: StudioLocation | null;
  now: number;
  onMarkPaid: (orderId: Id<"orders">) => Promise<void>;
  onPromote: (entryId: Id<"waitlistEntries">) => Promise<void>;
  onSetAttendance: (change: AttendanceChange) => void;
  overlay: OverlayControl;
  search: ScheduleSearch;
  studioId: Id<"studios">;
};

/**
 * One session, over the schedule: when and where, how full, everyone
 * booked with their payment and attendance, the waiting list, and the
 * ways out (cancel a booking, cancel the whole session).
 *
 * @internal
 */
export function SessionSheetView(props: SessionSheetProps) {
  const session = props.detail.session;
  const offering = props.detail.offering;
  const cancelled = session.status === "cancelled";
  const active = props.detail.roster.filter(isActive);
  const dropped = props.detail.roster.filter((entry) => !isActive(entry));
  const waiting = props.detail.waitlist
    .filter((row) => row.entry.status === "waiting" || row.entry.status === "offered")
    .toSorted((a, b) => a.entry.position - b.entry.position);
  const free = spotsLeft(session);
  const location = session.location ?? props.location;
  // Attendance is for a session under way or over; before it, the roster
  // shows when each person booked instead.
  const started = session.startsAt <= props.now;
  // Open on the heading, not the first toggle, so nothing looks pressed.
  const header = useRef<HTMLDivElement>(null);

  return (
    <Sheet {...props.overlay.rootProps}>
      <SheetContent
        className="w-full! gap-0 overflow-y-auto p-0 sm:max-w-xl!"
        closeLabel={m.close()}
        data-accent={props.accent}
        initialFocus={header}
        side="right"
      >
        <SheetHeader
          className="gap-3 border-b border-border/70 px-6 pt-6 pb-5 outline-none"
          ref={header}
          tabIndex={-1}
        >
          <div className="flex items-center gap-3">
            <KindBadge kind={offering.kind} />
            {cancelled ? (
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                {m.session_cancelled()}
              </span>
            ) : null}
          </div>
          <SheetTitle
            className={cn(
              "pr-8 font-display text-[1.7rem] leading-tight font-semibold tracking-tight",
              cancelled && "line-through decoration-2",
            )}
          >
            {localized(offering.title)}
          </SheetTitle>
          <SheetDescription className="text-[0.95rem] text-foreground/80">
            {m.roster_when({
              date: formatLocalDate({ date: session.localDate, style: "long" }),
              end: formatTime({ at: session.endsAt, timeZone: session.timeZone }),
              start: formatTime({ at: session.startsAt, timeZone: session.timeZone }),
            })}
          </SheetDescription>
          {location ? (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPinIcon className="size-3.5" />
              {[location.venueName, location.street, location.city].filter(Boolean).join(", ")}
            </p>
          ) : null}
          {cancelled ? (
            <div className="flex items-start gap-2 rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive">
              <BanIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                {session.cancelReason
                  ? m.roster_cancelled_reason({ reason: session.cancelReason })
                  : m.roster_cancelled_no_reason()}
              </span>
            </div>
          ) : (
            <div className="mt-1 grid grid-cols-3 gap-2">
              <Stat label={m.roster_stat_booked()}>
                <span>
                  {m.fill_count({ booked: session.bookedCount, capacity: session.capacity })}
                </span>
                <FillBar
                  booked={session.bookedCount}
                  capacity={session.capacity}
                  className="mt-1.5 w-full"
                />
              </Stat>
              <Stat label={m.roster_stat_free()}>{free}</Stat>
              <Stat label={m.roster_stat_waiting()}>{waiting.length}</Stat>
            </div>
          )}
        </SheetHeader>

        <section className="flex flex-col py-2">
          <h3 className="px-6 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {m.roster_title({ count: active.length })}
          </h3>
          {active.length === 0 ? (
            <p className="px-6 py-6 text-sm text-muted-foreground">{m.roster_empty()}</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {active.map((entry) => (
                <RosterRow
                  cancelled={cancelled}
                  course={offering.kind === "course"}
                  entry={entry}
                  key={entry.booking._id}
                  now={props.now}
                  onMarkPaid={props.onMarkPaid}
                  onSetAttendance={props.onSetAttendance}
                  search={props.search}
                  sessionId={session._id}
                  started={started}
                  studioId={props.studioId}
                />
              ))}
            </ul>
          )}
          {dropped.length > 0 ? (
            <details className="group mx-6 mt-2 rounded-xl border border-border/60 px-4 py-2.5">
              <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                {m.roster_cancelled_title({ count: dropped.length })}
              </summary>
              <ul className="mt-2 flex flex-col gap-2">
                {dropped.map((entry) => (
                  <li
                    className="flex items-center justify-between gap-3 text-sm"
                    key={entry.booking._id}
                  >
                    <span className="truncate text-muted-foreground line-through">
                      {entry.customer.name}
                    </span>
                    <span className="flex shrink-0 gap-2 text-xs text-muted-foreground">
                      <span>
                        {entry.booking.cancelledBy === "client"
                          ? m.roster_cancelled_by_client()
                          : m.roster_cancelled_by_coach()}
                      </span>
                      {entry.order.refundedOre > 0 ? (
                        <span>
                          {m.roster_refunded_amount({
                            amount: formatMoney({
                              currency: entry.order.currency,
                              ore: entry.order.refundedOre,
                            }),
                          })}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        {cancelled ? null : (
          <section className="flex flex-col border-t border-border/70 py-2">
            <h3 className="px-6 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {m.roster_waitlist_title({ count: waiting.length })}
            </h3>
            {offering.kind === "course" ? (
              <p className="px-6 pb-1 text-xs text-muted-foreground">
                {m.roster_course_queue_note()}
              </p>
            ) : null}
            {waiting.length === 0 ? (
              <p className="px-6 py-4 text-sm text-muted-foreground">{m.roster_waitlist_empty()}</p>
            ) : (
              <>
                <ul className="divide-y divide-border/60">
                  {waiting.map((row) => (
                    <WaitlistRow
                      canPromote={free > 0}
                      key={row.entry._id}
                      now={props.now}
                      onPromote={props.onPromote}
                      row={row}
                    />
                  ))}
                </ul>
                {free > 0 ? null : (
                  <p className="px-6 pt-1 pb-3 text-xs text-muted-foreground">
                    {m.roster_promote_hint()}
                  </p>
                )}
              </>
            )}
          </section>
        )}

        {cancelled ? null : (
          <footer className="mt-auto border-t border-border/70 px-6 py-4">
            <Link
              className={cn(buttonVariants({ variant: "destructive" }), "w-full")}
              params={{ sessionId: session._id, studioId: props.studioId }}
              resetScroll={false}
              search={props.search}
              state={{ overlay: true }}
              to="/studio/$studioId/schedule/$sessionId/cancel"
            >
              <XCircleIcon />
              {m.roster_cancel_session()}
            </Link>
          </footer>
        )}
        {props.children}
      </SheetContent>
    </Sheet>
  );
}

function Stat(props: { children: ReactNode; label: string }) {
  return (
    <div className="flex flex-col rounded-xl bg-muted/60 px-3 py-2.5">
      <span className="text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">
        {props.label}
      </span>
      <span className="font-display text-xl leading-tight font-semibold tabular-nums">
        {props.children}
      </span>
    </div>
  );
}

/** Paid by card, unpaid (pays at the studio), refunded… */
function PaymentBadge(props: { order: Order }) {
  const order = props.order;
  const tone =
    order.status === "paid"
      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
      : order.status === "pending"
        ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
        : "bg-muted text-muted-foreground";
  const label =
    order.status === "paid"
      ? m.roster_paid({ method: methodLabels[order.paymentMethod]() })
      : order.status === "pending"
        ? m.roster_unpaid()
        : order.status === "refunded"
          ? m.roster_refunded()
          : order.status === "partiallyRefunded"
            ? m.roster_partly_refunded()
            : m.roster_order_cancelled();
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", tone)}>
      {label}
    </span>
  );
}

function RosterRow(props: {
  cancelled: boolean;
  /** A course booking: the menu can also cancel the rest of the course. */
  course: boolean;
  entry: RosterEntry;
  now: number;
  onMarkPaid: (orderId: Id<"orders">) => Promise<void>;
  onSetAttendance: (change: AttendanceChange) => void;
  search: ScheduleSearch;
  sessionId: Id<"sessions">;
  /** Whether the session has started: attendance only from then. */
  started: boolean;
  studioId: Id<"studios">;
}) {
  const entry = props.entry;
  const status = entry.booking.status;
  const [paying, startPaying] = useTransition();
  const toggle = (next: "attended" | "noShow") => {
    props.onSetAttendance({
      bookingId: entry.booking._id,
      status: status === next ? "confirmed" : next,
    });
  };
  return (
    <li className="flex items-start gap-3 px-6 py-3.5">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
          status === "attended"
            ? "bg-studio text-studio-contrast"
            : status === "noShow"
              ? "bg-muted text-muted-foreground line-through"
              : "bg-studio-soft text-studio-ink",
        )}
      >
        {status === "attended" ? <CheckIcon className="size-4" /> : initials(entry.customer.name)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium">{entry.customer.name}</span>
        <span className="truncate text-xs text-muted-foreground">{entry.customer.email}</span>
        {entry.customer.notes ? (
          <span className="flex items-start gap-1 text-xs text-amber-800 dark:text-amber-300">
            <StickyNoteIcon className="mt-0.5 size-3 shrink-0" />
            <span className="line-clamp-2">{entry.customer.notes}</span>
          </span>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <PaymentBadge order={entry.order} />
            {entry.order.status === "pending" && !props.cancelled ? (
              <Button
                aria-busy={paying}
                disabled={paying}
                onClick={() => {
                  startPaying(() => props.onMarkPaid(entry.order._id));
                }}
                size="xs"
                type="button"
                variant="outline"
              >
                {paying ? <Spinner className="size-3" /> : null}
                {m.roster_mark_paid()}
              </Button>
            ) : null}
          </span>
          {props.cancelled ? null : (
            <div className="ml-auto flex items-center gap-1">
              {props.started ? (
                <div
                  aria-label={m.roster_attendance_label({ name: entry.customer.name })}
                  className="inline-flex rounded-lg border border-border/70 p-0.5"
                  role="group"
                >
                  <button
                    aria-pressed={status === "attended"}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      status === "attended"
                        ? "bg-studio text-studio-contrast"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => {
                      toggle("attended");
                    }}
                    type="button"
                  >
                    <CheckIcon className="size-3.5" />
                    {m.roster_attended()}
                  </button>
                  <button
                    aria-pressed={status === "noShow"}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      status === "noShow"
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => {
                      toggle("noShow");
                    }}
                    type="button"
                  >
                    <UserXIcon className="size-3.5" />
                    {m.roster_no_show()}
                  </button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground" title={m.roster_attendance_later()}>
                  {m.roster_booked_at({
                    when: formatRelative({ at: entry.booking.createdAt, now: props.now }),
                  })}
                </span>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={m.roster_more({ name: entry.customer.name })}
                  render={<Button size="icon-sm" type="button" variant="ghost" />}
                >
                  <MoreHorizontalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem
                    render={
                      <Link
                        params={{
                          bookingId: entry.booking._id,
                          sessionId: props.sessionId,
                          studioId: props.studioId,
                        }}
                        resetScroll={false}
                        search={props.search}
                        state={{ overlay: true }}
                        to="/studio/$studioId/schedule/$sessionId/bookings/$bookingId/cancel"
                      />
                    }
                    variant="destructive"
                  >
                    <XCircleIcon />
                    {m.roster_cancel_booking()}
                  </DropdownMenuItem>
                  {props.course ? (
                    <DropdownMenuItem
                      render={
                        <Link
                          params={{
                            orderId: entry.order._id,
                            sessionId: props.sessionId,
                            studioId: props.studioId,
                          }}
                          resetScroll={false}
                          search={props.search}
                          state={{ overlay: true }}
                          to="/studio/$studioId/schedule/$sessionId/orders/$orderId/cancel"
                        />
                      }
                      variant="destructive"
                    >
                      <CalendarXIcon />
                      {m.roster_cancel_order()}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function WaitlistRow(props: {
  canPromote: boolean;
  now: number;
  onPromote: (entryId: Id<"waitlistEntries">) => Promise<void>;
  row: { customer: { email: string; name: string }; entry: Doc<"waitlistEntries"> };
}) {
  const [promoting, startPromoting] = useTransition();
  const entry = props.row.entry;
  return (
    <li className="flex items-center gap-3 px-6 py-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold tabular-nums">
        {entry.position}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{props.row.customer.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {m.roster_joined({ when: formatRelative({ at: entry.createdAt, now: props.now }) })}
        </span>
      </span>
      <Button
        aria-busy={promoting}
        disabled={!props.canPromote || promoting}
        onClick={() => {
          startPromoting(() => props.onPromote(entry._id));
        }}
        size="sm"
        type="button"
        variant={props.canPromote ? "default" : "outline"}
      >
        {promoting ? <Spinner className="size-3.5" /> : null}
        {m.roster_promote()}
      </Button>
    </li>
  );
}

/**
 * The panel for a session that's gone (deleted, or a bad link).
 *
 * @internal
 */
export function SessionGoneView(props: { overlay: OverlayControl }) {
  return (
    <Sheet {...props.overlay.rootProps}>
      <SheetContent className="w-full! sm:max-w-md!" closeLabel={m.close()} side="right">
        <SheetHeader className="gap-2 px-6 pt-8">
          <SheetTitle className="font-display text-2xl font-semibold">
            {m.roster_gone_title()}
          </SheetTitle>
          <SheetDescription>{m.roster_gone_body()}</SheetDescription>
        </SheetHeader>
        <div className="px-6">
          <Button onClick={props.overlay.close} type="button" variant="outline">
            {m.roster_gone_back()}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
