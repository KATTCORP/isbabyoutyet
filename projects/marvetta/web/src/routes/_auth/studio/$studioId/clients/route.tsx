import { load, swr, useInfiniteQuery, useQuery } from "@raf-query/react";
import { createFileRoute, Outlet, stripSearchParams } from "@tanstack/react-router";
import { convexPaginatedQuery, convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use } from "react";

import { ClientsView } from "@/components/manage/clients/clients-view";
import { clientsSearchSchema, serverOrder } from "@/lib/clients-search";
import { minuteNow } from "@/lib/now";
import { m } from "@/paraglide/messages";

/** One page holds a small studio's whole list, so search and sort see everyone. */
export const CLIENTS_PAGE_SIZE = 200;

/**
 * The studio's clients, searched and sorted in the browser over the loaded
 * pages; the URL keeps the search and sort, and the client panel opens
 * over the list.
 */
export const Route = createFileRoute("/_auth/studio/$studioId/clients")({
  validateSearch: clientsSearchSchema,
  // The defaults stay out of the URL: `/clients`, not `/clients?q=&sort=name`.
  search: { middlewares: [stripSearchParams({ q: "", sort: "name" })] },
  // Only the server order picks what is loaded; typing a search reads nothing.
  loaderDeps: (opts) => ({ order: serverOrder(opts.search.sort) }),
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles] = await load(opts.context.queryClient, {
      clients: swr(convexPaginatedQuery(api.clients.list), {
        args: { order: opts.deps.order, studioId },
        numItems: CLIENTS_PAGE_SIZE,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    });
    return { ...handles, now: minuteNow() };
  },
  head: () => ({ meta: [{ title: m.clients_meta_title() }] }),
  component: ClientsPage,
});

function ClientsPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const params = Route.useParams();
  const navigate = Route.useNavigate();
  const [clientsThenable, clientsQuery] = useInfiniteQuery(
    convexPaginatedQuery(api.clients.list),
    data.clients,
  );
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const pages = use(clientsThenable);

  return (
    <>
      <ClientsView
        clients={pages.pages.flatMap((page) => page.page)}
        currency={use(settingsThenable).studio.currency}
        hasMore={clientsQuery.hasNextPage}
        loadingMore={clientsQuery.isFetchingNextPage}
        now={data.now}
        onLoadMore={() => {
          void clientsQuery.fetchNextPage();
        }}
        onQueryChange={(query) => {
          void navigate({
            replace: true,
            resetScroll: false,
            search: (previous) => ({ ...previous, q: query }),
          });
        }}
        onSortChange={(sort) => {
          void navigate({
            replace: true,
            resetScroll: false,
            search: (previous) => ({ ...previous, sort }),
          });
        }}
        query={search.q}
        sort={search.sort}
        studioId={params.studioId}
      />
      <Outlet />
    </>
  );
}
