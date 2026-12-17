import { createRouter } from "@tanstack/react-router";
import { addRouterTracing, reportRouterError } from "@workspace/sentry/browser";
import { QueryClientProvider } from "@raf-query/react";
import { setupRouterIntegration } from "@raf-query/react/tanstack-router";
import { subscribingReader } from "@workspace/convex-query";
import { ConvexHttpClient } from "convex/browser";
import { ConvexProvider } from "convex/react";

import "@/lib/paraglide-setup";
import { SessionConvexReactClient, setClientAnonymous, setClientToken } from "@/lib/auth-client";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { makeQueryClient } from "@/lib/query-client";
import { getAuth, requestConvex, requestHasSessionCookie } from "@/lib/request-convex";
import { routeTree } from "./routeTree.gen";
import type { RouterContext } from "./routes/__root";

registerAcceptLanguageStrategy();

/** What the server render hands the browser's router. */
type DehydratedRequest = {
  /** The request's cookie JWT, `null` when signed out. */
  authToken: string | null;
  /**
   * Whether the request carried a session cookie. Without one the visitor is
   * anonymous, and the browser starts that way without asking.
   */
  sessionCookie: boolean;
};

/**
 * Convex and auth wiring copied from Marvetta's (and Is Baby Out Yet?'s)
 * router: one raf-query client per server request reading through the
 * request's token, and in the browser a live client over the Convex
 * websocket.
 */
export function getRouter() {
  const convexUrl = import.meta.env.VITE_CONVEX_URL;
  if (!convexUrl) {
    throw new Error("VITE_CONVEX_URL is not set");
  }

  // expectAuth keeps SSR-authenticated query results from being dropped on
  // hydration; public pages still run once auth resolves as anonymous.
  // `SessionConvexReactClient` keeps mutations from going out anonymously
  // after the signed-in session expires.
  const convexClient = new SessionConvexReactClient(convexUrl, { expectAuth: true });
  // getRouter runs once per server request, so this HTTP client and the
  // QueryClient reading through it serve only this request. Its reads wait
  // for the request's cookie token; no route does.
  const server =
    globalThis.window === undefined
      ? requestConvex({ client: new ConvexHttpClient(convexUrl), fetchToken: getAuth })
      : null;
  const queryClient = server
    ? makeQueryClient({ isServer: true, live: null, reader: server.reader })
    : makeQueryClient({
        isServer: false,
        live: convexClient,
        reader: subscribingReader(convexClient),
      });

  const context: RouterContext = {
    convexClient,
    queryClient,
  };

  const router = createRouter({
    context,
    defaultHashScrollIntoView: { behavior: "smooth", block: "start" },
    // A new page starts at its top at once. Left at "auto" it inherits the
    // CSS smooth scrolling meant for in-page links, so pressing "Boka" low on
    // the home page glided the booking form up from the bottom.
    defaultOnCatch: reportRouterError,
    defaultPreload: "viewport",
    scrollRestorationBehavior: "instant",
    // raf-query is the cache of record, so preloaded loader data must be
    // immediately stale to the router: loaders re-run (as cheap `load` cache
    // hits) instead of the router serving its own snapshot.
    defaultPreloadStaleTime: 0,
    routeTree,
    scrollRestoration: true,
    // `setClientToken` and `setClientAnonymous` are the only `setAuth` owners
    // on the browser client. SSR ships the request's cookie JWT (`null` when
    // signed out); the client hands it to Convex before React mounts
    // (`expectAuth` keeps the socket paused until then). A visitor whose
    // request had no session cookie starts anonymous at once. One with a
    // cookie but no token asks `/convex/token`.
    dehydrate: async (): Promise<DehydratedRequest> => ({
      authToken: server ? await server.token() : null,
      sessionCookie: requestHasSessionCookie(),
    }),
    hydrate: (dehydrated) => {
      if (dehydrated.authToken === null && !dehydrated.sessionCookie) {
        setClientAnonymous(convexClient);
      } else {
        setClientToken(convexClient, dehydrated.authToken);
      }
    },
    Wrap: (props) => (
      <ConvexProvider client={convexClient}>
        <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
      </ConvexProvider>
    ),
  });

  setupRouterIntegration({ queryClient, router });
  addRouterTracing(router);

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
  interface HistoryState {
    /** Set by `BookLink` for a course with days to pick: the form lands on them (`booking-days.ts`). */
    bookDays: boolean | undefined;
  }
}
