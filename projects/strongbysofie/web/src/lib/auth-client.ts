import type { AppQueryClient } from "@/lib/query-client";
import { removeMany } from "@raf-query/react";
import type { ConvexWatchClient } from "@workspace/convex-query";
import { createAuthClient } from "better-auth/react";
import { convexClient } from "@convex-dev/better-auth/client/plugins";
import type {
  ArgsAndOptions,
  FunctionArgs,
  FunctionReference,
  FunctionReference_future,
  FunctionReturnType,
  OptionalRestArgs,
} from "convex/server";
import { ConvexReactClient } from "convex/react";
import type { MutationOptions } from "convex/react";
import type { AuthTokenFetcher } from "convex/browser";
import { parseConvexTokenFromAuthResponse } from "@strongbysofie/backend/src/convexToken";
import { isValidTimeZone, TIME_ZONE_HINT_HEADER } from "@strongbysofie/backend/src/timeZone";
import { convexQuery, watchConvexQuery } from "@workspace/convex-query";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { AuthError } from "@/lib/auth-error";
import { m } from "@/paraglide/messages";
import { clearFormDrafts } from "@workspace/ui-patterns/form";

function browserTimeZone() {
  try {
    const timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timeZone && isValidTimeZone(timeZone) ? timeZone : null;
  } catch {
    return null;
  }
}

/**
 * Headers for sign-in / sign-up: the browser's time zone, which the backend
 * stores on a new user's profile (`profileBootstrap.ts`).
 *
 * @internal
 */
export function getBrowserAuthHeaders() {
  const timeZone = globalThis.window === undefined ? null : browserTimeZone();
  return timeZone ? { [TIME_ZONE_HINT_HEADER]: timeZone } : {};
}

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_SITE_URL,
  // Look up `fetch` per request instead of capturing it at startup, so tests
  // can stub the host API.
  fetchOptions: { customFetchImpl: (input, init) => globalThis.fetch(input, init) },
  plugins: [convexClient()],
});

/**
 * Rejects a mutation or action that would otherwise reach the server as an
 * anonymous caller because the signed-in session is gone. Callers show its
 * message like any other failed save.
 *
 * @internal exported for tests
 */
export class SessionExpiredError extends Error {
  override name = "SessionExpiredError";

  constructor() {
    super(m.auth_session_expired());
  }
}

/** `setAuth`'s optional `onChange` / `onRefreshChange`, passed through. */
type SetAuthCallbacks =
  Parameters<ConvexReactClient["setAuth"]> extends [unknown, ...infer Rest] ? Rest : never;

/**
 * Browser Convex client that never sends a mutation or action for a session
 * that is gone.
 *
 * When Convex needs a fresh token (a scheduled refresh, or the server
 * rejecting an expired one) it calls the `setAuth` fetcher. If
 * `/convex/token` returns no token (session expired or revoked, or the
 * request failed), Convex clears auth and then sends everything queued during
 * the fetch, and every later call, as an anonymous caller. Signed-in
 * functions then throw "Not authenticated" on the server, which Sentry
 * reports. So this client waits for an in-flight token fetch before it sends
 * anything, and once a signed-in session fails to refresh it rejects with
 * {@link SessionExpiredError} until the next sign-in or sign-out. A call that
 * was already sent when the server rejects the token can still be resent
 * anonymously, because Convex gives no way to withdraw it.
 */
export class SessionConvexReactClient extends ConvexReactClient {
  #generation = 0;
  #hasSession = false;
  #pendingTokenFetch: Promise<void> | null = null;
  #sessionLost = false;

  /** A new identity (sign-in, sign-up, hydration) starts a new session. */
  override setAuth(fetchToken: AuthTokenFetcher, ...callbacks: SetAuthCallbacks) {
    this.#resetSession();
    const generation = this.#generation;
    super.setAuth(
      (opts) => {
        const fetching = fetchToken(opts);
        const settle = (token: string | null | undefined) => {
          if (generation !== this.#generation) {
            return;
          }
          if (token) {
            this.#hasSession = true;
          } else if (this.#hasSession) {
            this.#sessionLost = true;
          }
          if (this.#pendingTokenFetch === pending) {
            this.#pendingTokenFetch = null;
          }
        };
        const pending = fetching.then(settle, () => {
          settle(null);
        });
        this.#pendingTokenFetch = pending;
        // Convex gets the token only after `settle`, so a held call sees the loss
        // before Convex sends anything as anonymous.
        return pending.then(() => fetching);
      },
      ...callbacks,
    );
  }

  #resetSession() {
    this.#generation += 1;
    this.#hasSession = false;
    this.#pendingTokenFetch = null;
    this.#sessionLost = false;
  }

  /** Signing out is not losing a session: anonymous calls go out again. */
  override clearAuth() {
    this.#resetSession();
    super.clearAuth();
  }

  override mutation<
    Mutation extends FunctionReference<"mutation"> | FunctionReference_future<"mutation">,
  >(
    mutation: Mutation,
    ...argsAndOptions: ArgsAndOptions<Mutation, MutationOptions<FunctionArgs<Mutation>>>
  ): Promise<FunctionReturnType<Mutation>> {
    return this.#whenSessionLive(() => super.mutation(mutation, ...argsAndOptions));
  }

  override action<Action extends FunctionReference<"action"> | FunctionReference_future<"action">>(
    action: Action,
    ...args: OptionalRestArgs<Action>
  ): Promise<FunctionReturnType<Action>> {
    return this.#whenSessionLive(() => super.action(action, ...args));
  }

  #whenSessionLive<TResult>(send: () => Promise<TResult>): Promise<TResult> {
    const pending = this.#pendingTokenFetch;
    if (!pending && !this.#sessionLost) {
      // Send synchronously so optimistic updates apply in the same tick.
      return send();
    }
    return (pending ?? Promise.resolve()).then(() => {
      if (this.#sessionLost) {
        throw new SessionExpiredError();
      }
      return send();
    });
  }
}

/**
 * Sole `setAuth` owner for the browser Convex client (router `hydrate`, login,
 * signup). A known JWT (SSR cookie, sign-in response) authenticates without a
 * round trip; `null` and every later refresh go to `/convex/token`, which
 * answers 401 for anonymous visitors and re-mints for a live session cookie.
 *
 * Sign-out uses {@link clearClientToken} instead: `setAuth` pauses the socket
 * while it fetches, and a `clearAuth` issued during that pause is dropped, so
 * the server would keep the old identity.
 */
export function setClientToken(convexReactClient: ConvexReactClient, token: string | null) {
  let nextToken = token;
  convexReactClient.setAuth(async (opts) => {
    if (!opts.forceRefreshToken && nextToken) {
      return nextToken;
    }
    const result = await authClient.convex
      .token({ fetchOptions: { throw: false } })
      .catch(() => null);

    nextToken = result?.data?.token ?? null;
    return nextToken;
  });
}

/**
 * Start as an anonymous visitor at once (router `hydrate`, when the request
 * carried no session cookie). `setClientToken` with `null` asks
 * `/convex/token` twice before the socket sends anything, and for a visitor
 * without a session both answers are known to be 401.
 */
export function setClientAnonymous(convexReactClient: ConvexReactClient) {
  convexReactClient.setAuth(async () => null);
}

/**
 * Drop the identity on the live socket right away (sign-out).
 *
 * @internal exported for tests
 */
export function clearClientToken(convexReactClient: ConvexReactClient) {
  convexReactClient.clearAuth();
}

export type MePresence = "present" | "absent";

function meMatchesPresence(
  value: FunctionReturnType<typeof api.profile.get> | undefined,
  presence: MePresence,
) {
  if (value === undefined) {
    return false;
  }
  switch (presence) {
    case "present":
      return value !== null;
    case "absent":
      return value === null;
    default: {
      const _exhaustive: never = presence;
      return _exhaustive;
    }
  }
}

/** @internal So a stuck websocket cannot pin the submit button forever. */
export const SETTLED_ME_WAIT_MS = 10_000;

/**
 * Watches `profile.get` (call this *before* sign-in / sign-up / sign-out) and
 * resolves once a value matches `opts.presence`, or after
 * {@link SETTLED_ME_WAIT_MS}.
 *
 * On a match every other cache entry is removed, so the next screen loads
 * with the new identity.
 *
 * @internal
 */
export async function waitForMe(opts: {
  convexClient: ConvexWatchClient;
  presence: MePresence;
  queryClient: AppQueryClient;
}) {
  // Convex can answer with the old identity until the auth change re-runs the
  // query, so wait for a matching value instead of reading once.
  const matched = Promise.withResolvers<boolean>();
  const timer = setTimeout(() => {
    matched.resolve(false);
  }, SETTLED_ME_WAIT_MS);
  const stop = watchConvexQuery(
    { client: opts.convexClient, queryClient: opts.queryClient },
    {
      args: {},
      onValue: (value) => {
        if (meMatchesPresence(value, opts.presence)) {
          matched.resolve(true);
        }
      },
      query: api.profile.get,
    },
  );
  const settled = await matched.promise;
  clearTimeout(timer);
  stop();
  if (settled) {
    const meKey = convexQuery(api.profile.get)({}).queryKey;
    removeMany(opts.queryClient, {
      where: (query) => query.queryKey[0] !== meKey[0] || query.queryKey[1] !== meKey[1],
    });
  }
}

/**
 * What a failed Better Auth client call resolves with, as far as the message
 * needs it: the HTTP status and, for Better Auth's own errors, a code.
 */
type AuthClientError = Partial<Record<"code", string>> & { status: number };

/**
 * A user-facing message for a failed auth call. Better Auth's own messages
 * are English, so known codes map to the catalog and everything else gets the
 * action's `fallback`.
 *
 * @internal exported for tests
 */
export function authErrorMessage(opts: { error: AuthClientError; fallback: string }) {
  if (opts.error.status === 429) {
    return m.auth_error_rate_limited();
  }
  switch (opts.error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return m.auth_error_credentials();
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return m.auth_error_email_taken();
    case "PASSWORD_TOO_SHORT":
      return m.auth_validation_password_too_short();
    case "INVALID_TOKEN":
      return m.auth_reset_link_invalid();
    default:
      return opts.fallback;
  }
}

type AuthThenGoOpts = {
  convexClient: ConvexReactClient;
  navigate: () => Promise<void> | void;
  queryClient: AppQueryClient;
};

/** Sign in, then SPA-navigate. Callers own the destination. */
export async function signInThenGo(
  values: { email: string; password: string },
  opts: AuthThenGoOpts,
) {
  const settled = waitForMe({
    convexClient: opts.convexClient,
    presence: "present",
    queryClient: opts.queryClient,
  });
  const result = await authClient.signIn.email(
    { email: values.email, password: values.password, rememberMe: true },
    { headers: getBrowserAuthHeaders() },
  );
  if (result.error) {
    throw new AuthError(
      authErrorMessage({ error: result.error, fallback: m.auth_sign_in_failed() }),
    );
  }
  setClientToken(opts.convexClient, parseConvexTokenFromAuthResponse(result.data));
  await settled;
  await opts.navigate();
}

/** What the sign-up form sends. */
export type NewAccount = {
  email: string;
  name: string;
  password: string;
};

/**
 * Create an account, then SPA-navigate. Sign-up is open (nothing public links
 * to it yet); a new account is never an admin.
 */
export async function signUpThenGo(values: NewAccount, opts: AuthThenGoOpts) {
  const settled = waitForMe({
    convexClient: opts.convexClient,
    presence: "present",
    queryClient: opts.queryClient,
  });
  const result = await authClient.signUp.email(
    { email: values.email, name: values.name, password: values.password },
    { headers: getBrowserAuthHeaders() },
  );
  if (result.error) {
    throw new AuthError(
      authErrorMessage({ error: result.error, fallback: m.auth_sign_up_failed() }),
    );
  }
  setClientToken(opts.convexClient, parseConvexTokenFromAuthResponse(result.data));
  await settled;
  await opts.navigate();
}

type GoOpts = {
  navigate: () => Promise<void> | void;
};

/**
 * Email a reset link, then SPA-navigate (the forgot-password page marks
 * itself sent through the URL). No Convex identity changes here.
 */
export async function requestPasswordResetThenGo(values: { email: string }, opts: GoOpts) {
  const result = await authClient.requestPasswordReset({
    email: values.email,
    redirectTo: `${import.meta.env.VITE_SITE_URL}/auth/reset-password`,
  });
  if (result.error) {
    throw new AuthError(
      authErrorMessage({ error: result.error, fallback: m.auth_reset_request_failed() }),
    );
  }
  await opts.navigate();
}

/**
 * Set the new password from a reset link, then SPA-navigate. Better Auth does
 * not open a session here (and revokes the old ones), so the destination is
 * the login page and there is no Convex identity to wait for.
 */
export async function resetPasswordThenGo(
  values: { newPassword: string; token: string },
  opts: GoOpts,
) {
  const result = await authClient.resetPassword({
    newPassword: values.newPassword,
    token: values.token,
  });
  if (result.error) {
    throw new AuthError(authErrorMessage({ error: result.error, fallback: m.auth_reset_failed() }));
  }
  await opts.navigate();
}

/** Sign out, then SPA-navigate. Callers own the destination (usually home). */
export async function signOutThenGo(opts: AuthThenGoOpts) {
  const settled = waitForMe({
    convexClient: opts.convexClient,
    presence: "absent",
    queryClient: opts.queryClient,
  });
  const result = await authClient.signOut();
  if (result.error) {
    throw new AuthError(
      authErrorMessage({ error: result.error, fallback: m.auth_sign_out_failed() }),
    );
  }
  // What this person typed into a form stays theirs: the next one to sign
  // in on this browser starts from nothing.
  clearFormDrafts();
  clearClientToken(opts.convexClient);
  await settled;
  await opts.navigate();
}
