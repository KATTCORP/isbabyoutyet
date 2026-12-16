import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import { z } from "zod";

const SORTS = ["name", "newest", "value", "bookings", "recent"] as const;
export type ClientSort = (typeof SORTS)[number];

function isSort(value: string): value is ClientSort {
  return SORTS.some((sort) => sort === value);
}

/** Every sort, in the order the picker lists them. */
export const CLIENT_SORTS: ReadonlyArray<ClientSort> = SORTS;

/**
 * The client list's URL state: the search text and how it's sorted. A bad
 * value falls back instead of failing the page.
 */
export const clientsSearchSchema = z.object({
  q: z
    .string()
    .optional()
    .transform((value) => value ?? ""),
  sort: z
    .string()
    .optional()
    .transform((value): ClientSort => (value && isSort(value) ? value : "name")),
});

/** The server order to load pages in: newest first for "newest", by name otherwise. */
export function serverOrder(sort: ClientSort): "name" | "newest" {
  return sort === "newest" ? "newest" : "name";
}

type Customer = Doc<"customers">;

const compare = {
  bookings: (a: Customer, b: Customer) => b.bookingCount - a.bookingCount,
  name: (a: Customer, b: Customer) => a.name.localeCompare(b.name),
  newest: (a: Customer, b: Customer) => b.createdAt - a.createdAt,
  recent: (a: Customer, b: Customer) => (b.lastVisitAt ?? -1) - (a.lastVisitAt ?? -1),
  value: (a: Customer, b: Customer) => b.lifetimeValueOre - a.lifetimeValueOre,
} satisfies Record<ClientSort, (a: Customer, b: Customer) => number>;

/** Folds case and accents, so "asa" finds "Åsa". */
function fold(text: string): string {
  return text
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * The loaded clients matching `query` (any word in the name or email),
 * sorted; ties keep name order.
 */
export function visibleClients(opts: {
  clients: Array<Customer>;
  query: string;
  sort: ClientSort;
}): Array<Customer> {
  const words = fold(opts.query).split(/\s+/).filter(Boolean);
  const matching = opts.clients.filter((client) => {
    const haystack = fold(`${client.name} ${client.email}`);
    return words.every((word) => haystack.includes(word));
  });
  return matching.toSorted((a, b) => compare[opts.sort](a, b) || compare.name(a, b));
}
