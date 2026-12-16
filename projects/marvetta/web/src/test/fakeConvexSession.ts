import { ConvexReactClient } from "convex/react";
import type {
  DefaultFunctionArgs,
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from "convex/server";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type { Value } from "convex/values";
import { vi } from "vitest";
import { api } from "@marvetta/backend/convex/_generated/api";

import type { AuthConvexClient } from "@/lib/auth-client";
import { stubQueryClientResource } from "@/test/stubQueryClient";

export type Profile = NonNullable<FunctionReturnType<typeof api.profile.get>>;

export const SOPHIE = {
  email: "sophie@example.com",
  emailVerified: false,
  locale: "en-GB",
  name: "Sophie",
  timeZone: "Europe/Stockholm",
} as const satisfies Profile;

/** Whether the fake backend sees the coach as signed in; tests may flip it. */
type FakeSessionState = { signedIn: boolean };

type Answer = (args: DefaultFunctionArgs) => Value | Promise<Value>;

/** What a fake function answers for its args (a throw is its error). */
type Run<Reference extends FunctionReference<"query" | "mutation">> = (
  args: FunctionArgs<Reference>,
) => FunctionReturnType<Reference> | Promise<FunctionReturnType<Reference>>;

/** A mutation the app sent, by function name (`roster:setAttendance`). */
export type SentMutation = { args: DefaultFunctionArgs; name: string };

/**
 * An in-memory Convex backend with one coach, `profile`, and the browser
 * client the auth flows drive. `profile.get` answers `profile` while the
 * client holds a token and `null` otherwise; every other query answers what
 * the test registered with `answer`, and throws `NOT_AUTHENTICATED` while
 * signed out, as the studio functions do (`answerPublic` registers one that
 * answers anyone, like the public studio pages). Mutations run the handler given to
 * `onMutation` (or resolve `null`), are recorded in `mutations`, and then
 * re-run the live queries, as the server would.
 *
 * Like `ConvexReactClient`, `setAuth` asks its token fetcher, and both
 * `setAuth` and `clearAuth` re-run the live queries with the new identity.
 */
export function fakeConvexSessionResource(opts: { profile: Profile; signedIn: boolean }) {
  const session: FakeSessionState = { signedIn: opts.signedIn };
  const answers = new Map<string, Answer>();
  /** Queries that answer signed out too, like the public studio pages'. */
  const publicNames = new Set<string>();
  const mutationHandlers = new Map<string, Answer>();
  const mutations: Array<SentMutation> = [];

  const stub = stubQueryClientResource(async (query, args) => {
    const name = getFunctionName(query);
    if (name === getFunctionName(api.profile.get)) {
      return session.signedIn ? opts.profile : null;
    }
    if (!session.signedIn && !publicNames.has(name)) {
      throw new ConvexError({ code: "NOT_AUTHENTICATED", message: "Sign in first." });
    }
    const run = answers.get(name);
    if (!run) {
      throw new Error(`The fake backend has no answer for ${name}`);
    }
    return run(args);
  });

  const setAuth = vi.fn<ConvexReactClient["setAuth"]>((fetchToken) => {
    void fetchToken({ forceRefreshToken: false }).then(async (token) => {
      session.signedIn = Boolean(token);
      await stub.backend.refresh();
    });
  });
  const clearAuth = vi.fn<ConvexReactClient["clearAuth"]>(() => {
    session.signedIn = false;
    void stub.backend.refresh();
  });
  const convexClient: AuthConvexClient = {
    clearAuth,
    setAuth,
    watchQuery: stub.backend.client.watchQuery,
  };

  // A real client never connects until a query or mutation needs its
  // socket; `useMutation` only ever calls `mutation`, answered here.
  const mutationClient = new ConvexReactClient("https://fake-session.convex.cloud");
  vi.spyOn(mutationClient, "mutation").mockImplementation(async (reference, ...argsAndOptions) => {
    const name = getFunctionName(reference);
    const args: DefaultFunctionArgs = argsAndOptions[0] ?? {};
    mutations.push({ args, name });
    const handler = mutationHandlers.get(name);
    const result = handler ? await handler(args) : null;
    await stub.backend.refresh();
    // SAFETY: the handler registered for this name returns this mutation's result type.
    return result as FunctionReturnType<typeof reference>;
  });

  /** Answers `query` with `run(args)` from now on (sync or async; a throw is the query's error). */
  function answer<Query extends FunctionReference<"query">>(query: Query, run: Run<Query>) {
    // SAFETY: the map is keyed by this query's name, so it only ever gets this query's args.
    answers.set(getFunctionName(query), run as Answer);
  }

  /** Like {@link answer}, for a public query: it answers signed out too. */
  function answerPublic<Query extends FunctionReference<"query">>(query: Query, run: Run<Query>) {
    answer(query, run);
    publicNames.add(getFunctionName(query));
  }

  /** Runs `run(args)` for `mutation` from now on; its result is the mutation's. */
  function onMutation<Mutation extends FunctionReference<"mutation">>(
    mutation: Mutation,
    run: Run<Mutation>,
  ) {
    // SAFETY: the map is keyed by this mutation's name, so it only ever gets its args.
    mutationHandlers.set(getFunctionName(mutation), run as Answer);
  }

  return Object.assign(stub, {
    answer,
    answerPublic,
    clearAuth,
    convexClient,
    /** The client `ConvexProvider` hands `useMutation` in `renderApp`. */
    mutationClient,
    /** Every mutation the app sent, oldest first. */
    mutations,
    onMutation,
    session,
    setAuth,
  });
}

export type FakeConvexSession = ReturnType<typeof fakeConvexSessionResource>;

/** The mutations `session` was sent with `name`'s function, in order. */
export function sentMutations(
  session: FakeConvexSession,
  mutation: FunctionReference<"mutation">,
): Array<DefaultFunctionArgs> {
  const name = getFunctionName(mutation);
  return session.mutations.filter((sent) => sent.name === name).map((sent) => sent.args);
}
