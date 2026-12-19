import { Link } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { Doc, Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { BookingStatus } from "@marvetta/backend/convex/validators";
import { SheetContent } from "@workspace/ui-patterns/overlays";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Sheet, SheetDescription, SheetTitle } from "@workspace/ui/components/sheet";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "cn";
import { ChevronRightIcon, LanguagesIcon, MailCheckIcon, MailXIcon } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { Form, FormGuardProvider, SubmitButton, useZodForm } from "@/components/Form";
import { KindBadge } from "@/components/manage/ui";
import {
  formatCount,
  formatDay,
  formatMoney,
  formatRelative,
  formatTime,
  initials,
  localized,
} from "@/lib/format";
import type { OverlayControl } from "@/lib/overlay-nav";
import { weekSearch } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";

/** @internal exported for tests */
export type ClientDetail = FunctionReturnType<typeof api.clients.get>;

const NOTES_MAX = 2000;

const bookingStatus = {
  attended: {
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    label: m.client_booking_attended,
  },
  cancelled: { className: "bg-muted text-muted-foreground", label: m.client_booking_cancelled },
  confirmed: { className: "bg-studio-soft text-studio-ink", label: m.client_booking_confirmed },
  held: { className: "bg-studio-soft text-studio-ink", label: m.client_booking_held },
  noShow: {
    className: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
    label: m.client_booking_no_show,
  },
} satisfies Record<BookingStatus, { className: string; label: () => string }>;

const orderStatus = {
  cancelled: m.client_order_cancelled,
  paid: m.client_order_paid,
  partiallyRefunded: m.client_order_partly_refunded,
  pending: m.client_order_pending,
  refunded: m.client_order_refunded_status,
} satisfies Record<Doc<"orders">["status"], () => string>;

const paymentMethods = {
  card: m.client_method_card,
  on_site: m.client_method_on_site,
  swish: m.client_method_swish,
} satisfies Record<Doc<"orders">["paymentMethod"], () => string>;

const waitlistStatus = {
  expired: m.client_waitlist_expired,
  offered: m.client_waitlist_offered,
  promoted: m.client_waitlist_promoted,
  waiting: m.client_waitlist_waiting,
} satisfies Record<Doc<"waitlistEntries">["status"], () => string>;

function notesSchema() {
  return z.object({ notes: z.string().max(NOTES_MAX, m.client_notes_too_long()) });
}

export type ClientSheetProps = {
  /** The nested dialog's outlet (cancel an order), rendered inside the panel so it stacks on it. */
  children: ReactNode;
  currency: string;
  detail: ClientDetail;
  now: number;
  onSaveNotes: (notes: string) => Promise<void>;
  overlay: OverlayControl;
  studioId: Id<"studios">;
  /** The studio's clock, for dates that aren't a session's. */
  timeZone: string;
};

/**
 * One client, in a panel over the list: who they are, what they've spent,
 * every booking (each opens its session), orders, queue places and the
 * coach's private notes.
 *
 * @internal
 */
export function ClientSheetView(props: ClientSheetProps) {
  const customer = props.detail.customer;
  // History comes newest first: upcoming sessions read best soonest first.
  const upcoming = props.detail.history
    .filter((row) => row.session.startsAt >= props.now)
    .toReversed();
  const past = props.detail.history.filter((row) => row.session.startsAt < props.now);
  const toGo = sessionsToGo({ history: props.detail.history, now: props.now });

  return (
    <Sheet {...props.overlay.rootProps}>
      <SheetContent
        className="w-full gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
        closeLabel={m.close()}
        side="right"
      >
        <header className="flex flex-col gap-4 border-b border-border/70 px-6 pt-8 pb-6">
          <div className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-studio-soft font-display text-lg font-semibold text-studio-ink">
              {initials(customer.name)}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <SheetTitle className="truncate font-display text-2xl font-semibold tracking-tight">
                {customer.name}
              </SheetTitle>
              <SheetDescription className="truncate">
                <a
                  className="outline-none hover:text-foreground hover:underline focus-visible:underline"
                  href={`mailto:${customer.email}`}
                >
                  {customer.email}
                </a>
              </SheetDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Chip>
              {m.client_since({
                date: formatDay({
                  at: customer.createdAt,
                  now: props.now,
                  timeZone: props.timeZone,
                }),
              })}
            </Chip>
            <Chip>
              <LanguagesIcon className="size-3.5" />
              {customer.locale === "sv" ? m.locale_sv() : m.locale_en_gb()}
            </Chip>
            <Chip>
              {customer.marketingConsentAt === null ? (
                <MailXIcon className="size-3.5" />
              ) : (
                <MailCheckIcon className="size-3.5 text-studio" />
              )}
              {customer.marketingConsentAt === null
                ? m.client_consent_no()
                : m.client_consent_yes()}
            </Chip>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            <Stat
              label={m.client_stat_value()}
              value={formatMoney({ currency: props.currency, ore: customer.lifetimeValueOre })}
            />
            <Stat label={m.client_stat_bookings()} value={formatCount(customer.bookingCount)} />
            <Stat
              label={m.client_stat_last_visit()}
              value={
                customer.lastVisitAt === null
                  ? m.clients_never_visited()
                  : formatRelative({ at: customer.lastVisitAt, now: props.now })
              }
            />
          </dl>
        </header>

        <div className="flex flex-col gap-8 px-6 py-6">
          <FormGuardProvider guard={props.overlay.guard}>
            <NotesForm notes={customer.notes} onSave={props.onSaveNotes} />
          </FormGuardProvider>

          {upcoming.length > 0 ? (
            <Section title={m.client_upcoming_title()}>
              <HistoryList now={props.now} rows={upcoming} studioId={props.studioId} />
            </Section>
          ) : null}

          <Section title={m.client_history_title()}>
            {past.length === 0 ? (
              <Quiet>{m.client_history_empty()}</Quiet>
            ) : (
              <HistoryList now={props.now} rows={past} studioId={props.studioId} />
            )}
          </Section>

          <Section title={m.client_orders_title()}>
            {props.detail.orders.length === 0 ? (
              <Quiet>{m.client_orders_empty()}</Quiet>
            ) : (
              <ul className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/70">
                {props.detail.orders.map((order) => (
                  <li className="flex items-center gap-3 px-3.5 py-2.5 text-sm" key={order._id}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{localized(order.offeringTitle)}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatDay({
                          at: order.createdAt,
                          now: props.now,
                          timeZone: props.timeZone,
                        })}
                        {" · "}
                        {paymentMethods[order.paymentMethod]()}
                        {" · "}
                        {orderStatus[order.status]()}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="font-medium tabular-nums">
                        {formatMoney({ currency: order.currency, ore: order.totalOre })}
                      </span>
                      {order.refundedOre > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          {m.client_order_refunded({
                            amount: formatMoney({
                              currency: order.currency,
                              ore: order.refundedOre,
                            }),
                          })}
                        </span>
                      ) : null}
                      {(toGo.get(order._id) ?? 0) > 0 ? (
                        <span className="mt-1 flex items-center gap-2 text-xs">
                          <span className="text-muted-foreground">
                            {m.client_order_left({ count: toGo.get(order._id) ?? 0 })}
                          </span>
                          <Link
                            aria-label={m.client_order_cancel_label({
                              title: localized(order.offeringTitle),
                            })}
                            className="font-semibold text-destructive underline-offset-4 outline-none hover:underline focus-visible:underline"
                            params={{
                              customerId: customer._id,
                              orderId: order._id,
                              studioId: props.studioId,
                            }}
                            resetScroll={false}
                            search={true}
                            state={{ overlay: true }}
                            to="/studio/$studioId/clients/$customerId/orders/$orderId/cancel"
                          >
                            {m.client_order_cancel()}
                          </Link>
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {props.detail.waitlist.length > 0 ? (
            <Section title={m.client_queue_title()}>
              <ul className="flex flex-col gap-2">
                {props.detail.waitlist.map((entry) => (
                  <li
                    className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm"
                    key={entry._id}
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{localized(entry.offeringTitle)}</span>
                      <span className="text-xs text-muted-foreground">
                        {entry.sessionId === null
                          ? m.client_queue_course()
                          : m.client_queue_place({ position: entry.position })}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-medium text-studio-ink">
                      {waitlistStatus[entry.status]()}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
        {props.children}
      </SheetContent>
    </Sheet>
  );
}

type HistoryRow = ClientDetail["history"][number];

/** Per order, how many of its booked sessions are still to come (what "cancel the rest" takes). */
function sessionsToGo(opts: {
  history: Array<HistoryRow>;
  now: number;
}): Map<Id<"orders">, number> {
  const counts = new Map<Id<"orders">, number>();
  for (const row of opts.history) {
    const booked = row.booking.status === "confirmed" || row.booking.status === "held";
    if (booked && row.session.status === "scheduled" && row.session.startsAt > opts.now) {
      counts.set(row.booking.orderId, (counts.get(row.booking.orderId) ?? 0) + 1);
    }
  }
  return counts;
}

function HistoryList(props: { now: number; rows: Array<HistoryRow>; studioId: Id<"studios"> }) {
  return (
    <ul className="-mx-2 flex flex-col">
      {props.rows.map((row) => {
        const status = bookingStatus[row.booking.status];
        return (
          <li key={row.booking._id}>
            <Link
              className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/60"
              params={{ sessionId: row.session._id, studioId: props.studioId }}
              search={weekSearch(row.session.localDate)}
              to="/studio/$studioId/schedule/$sessionId"
            >
              <span className="flex min-w-14 shrink-0 flex-col text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                <span className="font-semibold text-foreground">
                  {formatDay({
                    at: row.session.startsAt,
                    now: props.now,
                    timeZone: row.session.timeZone,
                  })}
                </span>
                {formatTime({ at: row.session.startsAt, timeZone: row.session.timeZone })}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className={cn(
                    "truncate text-sm font-medium",
                    row.booking.status === "cancelled" && "text-muted-foreground line-through",
                  )}
                >
                  {localized(row.offering.title)}
                </span>
                <span className="flex items-center gap-2">
                  <KindBadge kind={row.offering.kind} />
                  {row.session.status === "cancelled" ? (
                    <span className="text-xs text-destructive">{m.client_session_cancelled()}</span>
                  ) : null}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                  status.className,
                )}
              >
                {status.label()}
              </span>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function NotesForm(props: { notes: string; onSave: (notes: string) => Promise<void> }) {
  const form = useZodForm({ defaultValues: { notes: props.notes }, schema: notesSchema() });
  return (
    <Form
      form={form}
      handleSubmit={async (values) => {
        await props.onSave(values.notes);
        form.reset({ notes: values.notes.trim() });
      }}
    >
      <FormField
        control={form.control}
        name="notes"
        render={(field) => (
          <FormItem className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
            <FormLabel className="text-[0.95rem] font-semibold">{m.client_notes_title()}</FormLabel>
            <FormDescription>{m.client_notes_description()}</FormDescription>
            <FormControl>
              <Textarea
                className="min-h-24 bg-background"
                placeholder={m.client_notes_placeholder()}
                {...field.field}
              />
            </FormControl>
            <FormMessage />
            <SubmitButton className="justify-self-start" size="sm">
              {m.client_notes_save()}
            </SubmitButton>
          </FormItem>
        )}
      />
    </Form>
  );
}

function Section(props: { children: ReactNode; title: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {props.title}
      </h3>
      {props.children}
    </section>
  );
}

function Quiet(props: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{props.children}</p>;
}

function Chip(props: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-2.5 py-1 font-medium text-muted-foreground">
      {props.children}
    </span>
  );
}

function Stat(props: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-muted/50 px-3 py-2.5">
      <dt className="text-[0.7rem] font-medium text-muted-foreground">{props.label}</dt>
      <dd className="font-display text-base leading-tight font-semibold tabular-nums sm:text-lg">
        {props.value}
      </dd>
    </div>
  );
}
