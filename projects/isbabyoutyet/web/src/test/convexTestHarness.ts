import type { AppQueryClient } from "@/lib/query-client";
import { removeAll } from "@raf-query/react";
import { makeTestConvexClient } from "@workspace/convex-query/testing";
import { convexTest } from "convex-test";
import { ConvexReactClient } from "convex/react";
import type { FunctionReturnType, UserIdentity } from "convex/server";
import type { Value } from "convex/values";
import schema from "@isbabyoutyet/backend/convex/schema";
import { makeAsyncResource } from "@isbabyoutyet/backend/convex/test.resource";
import { modules, registerComponents } from "@isbabyoutyet/backend/convex/test.setup";
import { makeBrowserQueryClient } from "@/lib/query-client";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

type ConvexTestRoot = ReturnType<typeof convexTest>;
type ConvexTestCaller = ConvexTestRoot | ReturnType<ConvexTestRoot["withIdentity"]>;

type ConvexQueryRef = Parameters<ConvexReactClient["query"]>[0];
type ConvexMutationRef = Parameters<ConvexReactClient["mutation"]>[0];
type ConvexActionRef = Parameters<ConvexReactClient["action"]>[0];

type ConvexCallerQuery = <TArgs>(query: ConvexQueryRef, args: TArgs) => Promise<Value>;
type ConvexCallerMutation = <TArgs>(mutation: ConvexMutationRef, args: TArgs) => Promise<Value>;
type ConvexCallerAction = <TArgs>(action: ConvexActionRef, args: TArgs) => Promise<Value>;

export type ConvexTestHarness = {
  client: ConvexTestCaller;
  convexClient: ConvexReactClient;
  queryClient: AppQueryClient;
  /** Re-run every live query, as the server would after a write made through `client`. */
  refresh: () => Promise<void>;
  t: ConvexTestRoot;
  /** Switch the active caller on the shared in-memory backend. */
  withIdentity: (identity: Partial<UserIdentity> | null) => Promise<ConvexTestHarness>;
};

/**
 * Boots a shared in-memory Convex backend (`convex-test`) and wires it into the
 * same raf-query + live Convex stack production uses (live once a provider
 * mounts the client) — no `vi.mock("convex/*")`,
 * no hand-built query results. Mutations, actions and identity switches re-run
 * every live query before they resolve, as the server pushes new results.
 */
export async function createConvexTestHarness(opts: { identity: Partial<UserIdentity> | null }) {
  const jsdomWindow = stubJsdomWindow();
  const t = convexTest(schema, modules);
  await registerComponents(t);
  let activeClient: ConvexTestCaller = opts.identity ? t.withIdentity(opts.identity) : t;

  function runQuery<TArgs>(query: ConvexQueryRef, args: TArgs) {
    // SAFETY: convex-test caller methods are generic over FunctionReference.
    return (activeClient.query as ConvexCallerQuery)(query, args);
  }

  function runMutation<TArgs>(mutation: ConvexMutationRef, args: TArgs) {
    // SAFETY: convex-test caller methods are generic over FunctionReference.
    return (activeClient.mutation as ConvexCallerMutation)(mutation, args);
  }

  function runAction<TArgs>(action: ConvexActionRef, args: TArgs) {
    // SAFETY: convex-test caller methods are generic over FunctionReference.
    return (activeClient.action as ConvexCallerAction)(action, args);
  }

  const backend = makeTestConvexClient(runQuery);

  // A real client never connects until a query or mutation needs its socket;
  // every call the app makes through it is answered by the in-memory backend.
  const convexClient = new ConvexReactClient("https://convex-test.convex.cloud");
  convexClient.action = async (action, ...argsAndOptions) => {
    const result = await runAction(action, argsAndOptions[0] ?? {});
    await backend.refresh();
    // SAFETY: convex-test ran this action, so the result is its return type.
    return result as FunctionReturnType<typeof action>;
  };
  convexClient.clearAuth = () => {};
  convexClient.mutation = async (mutation, ...argsAndOptions) => {
    const result = await runMutation(mutation, argsAndOptions[0] ?? {});
    await backend.refresh();
    // SAFETY: convex-test ran this mutation, so the result is its return type.
    return result as FunctionReturnType<typeof mutation>;
  };
  convexClient.query = async (query, ...args) => {
    // SAFETY: convex-test ran this query, so the result is its return type.
    return (await runQuery(query, args[0] ?? {})) as FunctionReturnType<typeof query>;
  };
  convexClient.setAuth = (_fetchToken, onChange) => {
    onChange?.(opts.identity !== null);
  };

  // Its live sync runs while a `QueryClientProvider` has it mounted, as in the app.
  const queryClient = makeBrowserQueryClient(backend.client);

  const harness: ConvexTestHarness = {
    get client() {
      return activeClient;
    },
    convexClient,
    queryClient,
    refresh: backend.refresh,
    get t() {
      return t;
    },
    async withIdentity(identity) {
      activeClient = identity ? t.withIdentity(identity) : t;
      await backend.refresh();
      return harness;
    },
  };

  return makeAsyncResource(harness, async () => {
    // Photo mutations schedule sharp thumbnail actions; let them finish while
    // the module graph is still alive instead of after environment teardown.
    await t.finishAllScheduledFunctions(() => {});
    removeAll(queryClient);
    await convexClient.close();
    jsdomWindow.restore();
  });
}
