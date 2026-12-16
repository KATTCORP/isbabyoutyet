import { Link } from "@tanstack/react-router";
import type { Doc, Id } from "@marvetta/backend/convex/_generated/dataModel";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import {
  ChevronRightIcon,
  MailCheckIcon,
  SearchIcon,
  SearchXIcon,
  StickyNoteIcon,
  UsersRoundIcon,
  XIcon,
} from "lucide-react";
import { useDeferredValue, useId } from "react";

import { EmptyState, PageHeader } from "@/components/manage/ui";
import { CLIENT_SORTS, visibleClients } from "@/lib/clients-search";
import type { ClientSort } from "@/lib/clients-search";
import { formatCount, formatMoney, formatRelative, initials } from "@/lib/format";
import { m } from "@/paraglide/messages";

const sortLabels = {
  bookings: m.clients_sort_bookings,
  name: m.clients_sort_name,
  newest: m.clients_sort_newest,
  recent: m.clients_sort_recent,
  value: m.clients_sort_value,
} satisfies Record<ClientSort, () => string>;

export type ClientsViewProps = {
  /** Every client loaded so far, in the server's order. */
  clients: Array<Doc<"customers">>;
  currency: string;
  /** More pages wait on the server. */
  hasMore: boolean;
  loadingMore: boolean;
  now: number;
  onLoadMore: () => void;
  /** The coach typed in the search box: put it in the URL. */
  onQueryChange: (query: string) => void;
  onSortChange: (sort: ClientSort) => void;
  /** The URL's search text. */
  query: string;
  sort: ClientSort;
  studioId: Id<"studios">;
};

/**
 * The studio's clients: a summary strip, search and sort (in the URL,
 * applied here to the loaded rows), and a dense list that opens a client.
 *
 * @internal
 */
export function ClientsView(props: ClientsViewProps) {
  const query = useDeferredValue(props.query);
  const inputId = useId();
  const rows = visibleClients({ clients: props.clients, query, sort: props.sort });
  const totalValue = props.clients.reduce((sum, client) => sum + client.lifetimeValueOre, 0);
  const consenting = props.clients.filter((client) => client.marketingConsentAt !== null).length;
  const clearSearch = () => {
    const input = document.getElementById(inputId);
    if (input && "value" in input) {
      input.value = "";
    }
    props.onQueryChange("");
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={null}
        description={m.clients_description()}
        eyebrow={m.clients_eyebrow()}
        title={m.clients_title()}
      />

      {props.clients.length === 0 ? (
        <section className="rise-in rounded-2xl border border-border/70 bg-card">
          <EmptyState
            action={
              <Link
                className={buttonVariants({ variant: "outline" })}
                params={{ studioId: props.studioId }}
                to="/studio/$studioId/offerings"
              >
                {m.clients_empty_action()}
              </Link>
            }
            description={m.clients_empty_description()}
            icon={UsersRoundIcon}
            title={m.clients_empty_title()}
          />
        </section>
      ) : (
        <>
          <dl className="rise-in grid grid-cols-2 overflow-hidden rounded-2xl border border-border/70 bg-card sm:grid-cols-4">
            <SummaryCell
              label={m.clients_stat_clients()}
              value={`${formatCount(props.clients.length)}${props.hasMore ? "+" : ""}`}
            />
            <SummaryCell
              label={m.clients_stat_value()}
              value={formatMoney({ currency: props.currency, ore: totalValue })}
            />
            <SummaryCell
              label={m.clients_stat_average()}
              value={formatMoney({
                currency: props.currency,
                ore: Math.round(totalValue / props.clients.length / 100) * 100,
              })}
            />
            <SummaryCell label={m.clients_stat_consent()} value={formatCount(consenting)} />
          </dl>

          <div className="rise-in flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <label className="sr-only" htmlFor={inputId}>
                {m.clients_search_label()}
              </label>
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                autoComplete="off"
                className="h-10 w-full rounded-xl border border-input bg-card pr-9 pl-9 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.03)] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                defaultValue={props.query}
                id={inputId}
                onChange={(event) => {
                  props.onQueryChange(event.currentTarget.value);
                }}
                placeholder={m.clients_search_placeholder()}
                type="search"
              />
              {props.query ? (
                <button
                  aria-label={m.clients_clear_search()}
                  className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={clearSearch}
                  type="button"
                >
                  <XIcon className="size-3.5" />
                </button>
              ) : null}
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground md:hidden">
              {m.clients_sort_label()}
              <NativeSelect
                className="flex-1 [&_select]:h-10 [&_select]:rounded-xl [&_select]:bg-card"
                onChange={(event) => {
                  const next = CLIENT_SORTS.find((sort) => sort === event.currentTarget.value);
                  if (next) {
                    props.onSortChange(next);
                  }
                }}
                value={props.sort}
              >
                {CLIENT_SORTS.map((sort) => (
                  <NativeSelectOption key={sort} value={sort}>
                    {sortLabels[sort]()}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <nav aria-label={m.clients_sort_label()} className="hidden gap-1 md:flex">
              {CLIENT_SORTS.map((sort) => (
                <Link
                  aria-current={sort === props.sort ? "true" : undefined}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                    sort === props.sort
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                  key={sort}
                  params={{ studioId: props.studioId }}
                  replace
                  search={{ q: props.query, sort }}
                  to="/studio/$studioId/clients"
                >
                  {sortLabels[sort]()}
                </Link>
              ))}
            </nav>
          </div>

          <section className="rise-in overflow-hidden rounded-2xl border border-border/70 bg-card">
            {rows.length === 0 ? (
              <EmptyState
                action={
                  <Button onClick={clearSearch} type="button" variant="outline">
                    {m.clients_clear_search()}
                  </Button>
                }
                description={m.clients_no_match_description()}
                icon={SearchXIcon}
                title={m.clients_no_match_title({ query })}
              />
            ) : (
              <>
                <div
                  aria-hidden="true"
                  className="hidden grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1fr)_1rem] gap-4 border-b border-border/70 px-5 py-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase md:grid"
                >
                  <span>{m.clients_column_client()}</span>
                  <span className="text-right">{m.clients_column_value()}</span>
                  <span className="text-right">{m.clients_column_bookings()}</span>
                  <span className="text-right">{m.clients_column_last_visit()}</span>
                  <span />
                </div>
                <ul className="divide-y divide-border/60">
                  {rows.map((client) => (
                    <li key={client._id}>
                      <ClientRow
                        client={client}
                        currency={props.currency}
                        now={props.now}
                        query={props.query}
                        sort={props.sort}
                        studioId={props.studioId}
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <div className="flex flex-col items-center gap-3 pb-4">
            <p className="text-xs text-muted-foreground">
              {m.clients_showing({ shown: rows.length, total: props.clients.length })}
            </p>
            {props.hasMore ? (
              <Button
                aria-busy={props.loadingMore}
                disabled={props.loadingMore}
                onClick={props.onLoadMore}
                type="button"
                variant="outline"
              >
                {props.loadingMore ? <Spinner className="size-4" /> : null}
                {m.clients_load_more()}
              </Button>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCell(props: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-border/70 px-4 py-3 not-last:border-r max-sm:nth-2:border-r-0 max-sm:nth-[-n+2]:border-b sm:px-5 sm:py-4">
      <dt className="text-xs font-medium text-muted-foreground">{props.label}</dt>
      <dd className="font-display text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
        {props.value}
      </dd>
    </div>
  );
}

function ClientRow(props: {
  client: Doc<"customers">;
  currency: string;
  now: number;
  query: string;
  sort: ClientSort;
  studioId: Id<"studios">;
}) {
  const client = props.client;
  const value = formatMoney({ currency: props.currency, ore: client.lifetimeValueOre });
  const lastVisit =
    client.lastVisitAt === null
      ? m.clients_never_visited()
      : formatRelative({ at: client.lastVisitAt, now: props.now });
  return (
    <Link
      className="group grid grid-cols-[minmax(0,1fr)_1rem] items-center gap-4 px-5 py-3 transition-colors hover:bg-muted/50 md:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1fr)_1rem]"
      params={{ customerId: client._id, studioId: props.studioId }}
      search={{ q: props.query, sort: props.sort }}
      to="/studio/$studioId/clients/$customerId"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-studio-soft text-xs font-semibold text-studio-ink">
          {initials(client.name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium">{client.name}</span>
            {client.notes ? (
              <StickyNoteIcon
                aria-label={m.clients_has_notes()}
                className="size-3.5 shrink-0 text-amber-600"
                role="img"
              />
            ) : null}
            {client.marketingConsentAt === null ? null : (
              <MailCheckIcon
                aria-label={m.clients_consent()}
                className="size-3.5 shrink-0 text-studio"
                role="img"
              />
            )}
          </span>
          <span className="truncate text-xs text-muted-foreground">{client.email}</span>
          <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground md:hidden">
            <span className="font-medium text-foreground tabular-nums">{value}</span>
            <span aria-hidden="true">·</span>
            <span>{m.clients_bookings_count({ count: client.bookingCount })}</span>
            <span aria-hidden="true">·</span>
            <span>{lastVisit}</span>
          </span>
        </span>
      </span>
      <span className="hidden text-right font-medium tabular-nums md:block">{value}</span>
      <span className="hidden text-right text-muted-foreground tabular-nums md:block">
        {formatCount(client.bookingCount)}
      </span>
      <span
        className={cn(
          "hidden text-right text-sm md:block",
          client.lastVisitAt === null ? "text-muted-foreground/70" : "text-muted-foreground",
        )}
      >
        {lastVisit}
      </span>
      <ChevronRightIcon className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
