import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { BookingEmailKind } from "@strongbysofie/backend/src/emailDeliveries";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";

import { PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { MachineDiagram } from "@/components/admin/machine-diagram";
import { gapLabel, momentLabel } from "@/lib/admin-bookings";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type ActivityPage = NonNullable<FunctionReturnType<typeof api.activity.list>>;
type ActivityRow = ActivityPage["rows"][number];
type Diagrams = NonNullable<FunctionReturnType<typeof api.activity.diagrams>>;

/** What the log shows, as the address holds it. */
export type ActivityFilter = {
  readonly before: number | null;
  readonly machine: "adminNotice" | "booking" | "bookingEmail" | null;
  readonly problemsOnly: boolean;
  readonly reference: string | null;
};

const EMAIL_LABELS = {
  confirmation: m.admin_activity_email_confirmation,
  free: m.admin_activity_email_free,
  notification: m.admin_activity_email_notification,
  receipt: m.admin_activity_email_receipt,
} as const satisfies Record<BookingEmailKind, () => string>;

const BY_LABELS = {
  admin: m.admin_activity_by_admin,
  adminNotice: m.admin_activity_by_adminNotice,
  booking: m.admin_activity_by_booking,
  bookingEmail: m.admin_activity_by_bookingEmail,
  participant: m.admin_activity_by_participant,
  server: m.admin_activity_by_server,
  timer: m.admin_activity_by_timer,
} as const satisfies Record<string, () => string>;

/** What an admin did, in plain words, over the event's own name: the steps Sofie looks for. */
const ADMIN_EVENT_LABELS = {
  ADMIN_CANCELLED: m.admin_activity_event_cancelled,
  ADMIN_LET_IN_FREE: m.admin_activity_event_let_in_free,
  ADMIN_MARKED_PAID: m.admin_activity_event_marked_paid,
} as const satisfies Record<string, () => string>;

/** Which machine a step was: the booking's own, its admin notice, or one of its emails. */
function machineLabel(row: ActivityRow) {
  if (row.email !== null) {
    return m.admin_activity_machine_label_email({ kind: EMAIL_LABELS[row.email]() });
  }
  return row.machine === "adminNotice"
    ? m.admin_activity_machine_label_adminNotice()
    : m.admin_activity_machine_label_booking();
}

/** The machines the filter offers, as the address names them. */
const MACHINES = ["booking", "adminNotice", "bookingEmail"] as const;

/** The filters: a reference, which machine, problems only. A plain form, read when sent. */
function ActivityFilters(props: {
  readonly filter: ActivityFilter;
  readonly onFilter: (filter: ActivityFilter) => void;
}) {
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      data-activity-filters=""
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const machine = data.get("machine");
        const reference = String(data.get("reference") ?? "").trim();
        props.onFilter({
          before: null,
          machine: MACHINES.find((known) => known === machine) ?? null,
          problemsOnly: data.get("problemsOnly") === "on",
          reference: reference === "" ? null : reference.toUpperCase(),
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="activity-reference">{m.admin_activity_filter_reference()}</Label>
        <Input
          autoComplete="off"
          className="w-40 uppercase"
          defaultValue={props.filter.reference ?? ""}
          id="activity-reference"
          name="reference"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="activity-machine">{m.admin_activity_filter_machine()}</Label>
        <NativeSelect
          defaultValue={props.filter.machine ?? ""}
          id="activity-machine"
          name="machine"
        >
          <NativeSelectOption value="">{m.admin_activity_machine_all()}</NativeSelectOption>
          <NativeSelectOption value="booking">
            {m.admin_activity_machine_booking()}
          </NativeSelectOption>
          <NativeSelectOption value="adminNotice">
            {m.admin_activity_machine_adminNotice()}
          </NativeSelectOption>
          <NativeSelectOption value="bookingEmail">
            {m.admin_activity_machine_email()}
          </NativeSelectOption>
        </NativeSelect>
      </div>
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input defaultChecked={props.filter.problemsOnly} name="problemsOnly" type="checkbox" />
        {m.admin_activity_filter_problems()}
      </label>
      <Button type="submit">{m.admin_activity_filter_apply()}</Button>
      <Button
        onClick={() =>
          props.onFilter({ before: null, machine: null, problemsOnly: false, reference: null })
        }
        type="button"
        variant="outline"
      >
        {m.admin_activity_filter_clear()}
      </Button>
    </form>
  );
}

/** One step: a row of the table on wide screens, a card on a phone. */
function ActivityItem(props: {
  readonly locale: Locale;
  /** The same booking's step before this one, of those shown. */
  readonly previous: ActivityRow | null;
  readonly row: ActivityRow;
}) {
  const { row } = props;
  return (
    <li
      className={cn(
        "grid gap-1 border-b border-border py-3 text-sm sm:grid-cols-[10rem_8rem_10rem_1fr_1fr_7rem] sm:items-baseline sm:gap-3",
        row.problem && "text-destructive",
      )}
      data-activity-row=""
      data-problem={row.problem ? "" : undefined}
    >
      <span className="whitespace-nowrap text-muted-foreground">
        {momentLabel(row.at, props.locale)}
        {props.previous === null ? null : (
          <span className="block text-xs tabular-nums" data-activity-gap="">
            {m.admin_activity_later({
              duration: gapLabel(row.at - props.previous.at, props.locale),
            })}
          </span>
        )}
      </span>
      <span>
        <Link
          className={TEXT_LINK}
          search={{ reference: row.reference }}
          to="/admin/advanced/activity"
        >
          {row.reference}
        </Link>
      </span>
      <span>{machineLabel(row)}</span>
      <span className="font-mono break-all">
        {Object.entries(ADMIN_EVENT_LABELS).map(([event, label]) =>
          event === row.event ? (
            <span className="block font-sans font-semibold" data-activity-plain="" key={event}>
              {label()}
            </span>
          ) : null,
        )}
        {row.event}
        {row.problem ? (
          <Badge className="ml-2" variant="destructive">
            {m.admin_activity_problem()}
          </Badge>
        ) : null}
      </span>
      <span>
        {row.from} → {row.to}
        {row.ignored.length > 0 ? (
          <span className="block text-xs text-muted-foreground" data-activity-ignored="">
            {m.admin_activity_ignored({ reasons: row.ignored.join(" ") })}
          </span>
        ) : null}
      </span>
      <span className="text-muted-foreground">
        {Object.entries(BY_LABELS).find(([sender]) => sender === row.by)?.[1]() ?? row.by}
      </span>
    </li>
  );
}

/**
 * Avancerat → Aktivitet: what the booking and email machines did, newest
 * first, a page of bookings at a time (`activity.list`), filtered by a
 * reference, a machine or problems only; for one booking, its machines'
 * diagrams with the path it took (`activity.diagrams`).
 *
 * @internal Exported for tests.
 */
export function ActivityView(props: {
  readonly diagrams: Diagrams | null;
  readonly filter: ActivityFilter;
  readonly locale: Locale;
  readonly onFilter: (filter: ActivityFilter) => void;
  readonly page: ActivityPage;
}) {
  const { filter, page } = props;
  return (
    <div className="space-y-6" data-activity="">
      <PageHeader
        actions={null}
        intro={m.admin_activity_intro()}
        title={m.admin_activity_title()}
      />
      {/* Keyed on the filter: its fields are uncontrolled, so a new filter (a link, "Rensa", the back button) starts them over. */}
      <ActivityFilters filter={filter} key={JSON.stringify(filter)} onFilter={props.onFilter} />
      {props.diagrams === null ? null : (
        <section className="space-y-4" data-booking-diagrams={props.diagrams.reference}>
          <div className="space-y-1">
            <h2 className="font-display text-2xl uppercase">
              {m.admin_diagrams_title({ reference: props.diagrams.reference })}
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground">{m.admin_diagrams_intro()}</p>
          </div>
          <MachineDiagram
            diagram={props.diagrams.booking}
            locale={props.locale}
            title={m.admin_diagram_booking()}
          />
          <MachineDiagram
            diagram={props.diagrams.adminNotice}
            locale={props.locale}
            title={m.admin_diagram_adminNotice()}
          />
          {props.diagrams.emails.map((email) => (
            <MachineDiagram
              diagram={email}
              key={email.id}
              locale={props.locale}
              title={m.admin_diagram_email({ kind: EMAIL_LABELS[email.kind]() })}
            />
          ))}
        </section>
      )}
      {page.rows.length === 0 ? (
        <p className="text-muted-foreground">{m.admin_activity_empty()}</p>
      ) : (
        <div>
          <div
            aria-hidden="true"
            className="hidden border-b border-border pb-2 text-xs font-semibold text-muted-foreground uppercase sm:grid sm:grid-cols-[10rem_8rem_10rem_1fr_1fr_7rem] sm:gap-3"
          >
            <span>{m.admin_activity_col_time()}</span>
            <span>{m.admin_activity_col_reference()}</span>
            <span>{m.admin_activity_col_machine()}</span>
            <span>{m.admin_activity_col_event()}</span>
            <span>{m.admin_activity_col_change()}</span>
            <span>{m.admin_activity_col_by()}</span>
          </div>
          <ol aria-label={m.admin_activity_title()}>
            {page.rows.map((row, index) => (
              <ActivityItem
                key={`${row.bookingId}-${row.at}-${index}`}
                locale={props.locale}
                previous={
                  page.rows.slice(index + 1).find((older) => older.bookingId === row.bookingId) ??
                  null
                }
                row={row}
              />
            ))}
          </ol>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {filter.before === null ? null : (
          <Button onClick={() => props.onFilter({ ...filter, before: null })} variant="outline">
            {m.admin_activity_newest()}
          </Button>
        )}
        {page.nextBefore === null ? null : (
          <Button
            onClick={() => props.onFilter({ ...filter, before: page.nextBefore })}
            variant="outline"
          >
            {m.admin_activity_older()}
          </Button>
        )}
      </div>
    </div>
  );
}
