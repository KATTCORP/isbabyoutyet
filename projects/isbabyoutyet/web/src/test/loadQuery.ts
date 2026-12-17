import type { ClientFor, DataOf, LoadEntry, QueryFactory, QueryHandle } from "@raf-query/react";
import { invalidateMany, load } from "@raf-query/react";

/**
 * A loader's `load(queryClient, { query: entry })` for one `swr` or
 * `prefetch` entry: resolves with its handle as the handles route loaders
 * pass to components (`swr` once the cache has data, `prefetch` at once, for
 * readers to suspend on).
 */
export async function loadQuery<TFactory extends QueryFactory>(
  queryClient: ClientFor<TFactory>,
  entry: LoadEntry<TFactory, "prefetch" | "swr">,
): Promise<QueryHandle<TFactory>> {
  // SAFETY: `ClientFor` checked the client against the factory; `load` can't through a type parameter.
  const [handles] = await load(queryClient, { query: entry as LoadEntry });
  // SAFETY: the entry is this factory's, so its handle is too.
  return handles.query as QueryHandle<TFactory>;
}

/**
 * Fetch one `revalidate` entry's query now, cached or not, and resolve with
 * its data: what a refetch after an invalidation does.
 */
export async function fetchQueryData<TFactory extends QueryFactory>(
  queryClient: ClientFor<TFactory>,
  entry: LoadEntry<TFactory, "revalidate">,
): Promise<DataOf<TFactory>> {
  await invalidateMany(queryClient, entry.factory);
  // SAFETY: `ClientFor` checked the client against the factory; `load` can't through a type parameter.
  const [, data] = await load(queryClient, {
    query: entry as LoadEntry<QueryFactory, "revalidate">,
  });
  // SAFETY: a `revalidate` entry's data is its factory's.
  return (data as { readonly query: DataOf<TFactory> }).query;
}
