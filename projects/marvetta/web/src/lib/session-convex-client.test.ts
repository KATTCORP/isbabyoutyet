// @vitest-environment jsdom
import type { AuthTokenFetcher } from "convex/browser";
import { ConvexReactClient } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { expect, test, vi } from "vitest";
import { makeResource } from "@marvetta/backend/convex/test.resource";

import { SessionConvexReactClient, SessionExpiredError, setClientToken } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";

const save = makeFunctionReference<"mutation", { notes: string }, null>("clients:updateNotes");
const run = makeFunctionReference<"action", Record<string, never>, string>("demo:run");

/** Answers the oldest pending `/convex/token` request: a token, or `null` for a 401. */
type TokenEndpoint = { respond: (token: string | null) => Promise<void> };

/**
 * Stands in for `/convex/token`: each request stays pending until `respond`
 * answers it with a token, or with `null` for the 401 a missing session gets.
 */
function tokenEndpointResource() {
  const waiting: Array<(response: Response) => void> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          waiting.push(resolve);
        }),
    ),
  );
  const endpoint: TokenEndpoint = {
    async respond(token) {
      const resolve = await vi.waitFor(() => {
        const next = waiting.shift();
        if (!next) {
          throw new Error("no pending /convex/token request");
        }
        return next;
      });
      resolve(
        token === null
          ? Response.json({ message: "Unauthorized" }, { status: 401 })
          : Response.json({ token }),
      );
    },
  };
  return makeResource(endpoint, () => {
    vi.unstubAllGlobals();
  });
}

/**
 * A real `SessionConvexReactClient` without a socket: Convex's own `setAuth`
 * only records the token fetcher it would call, and what it sends resolves
 * with "sent".
 */
function sessionClientResource() {
  const convexClient = new SessionConvexReactClient("https://session-test.convex.cloud");
  const setAuth = vi.spyOn(ConvexReactClient.prototype, "setAuth").mockImplementation(() => {});
  const clearAuth = vi.spyOn(ConvexReactClient.prototype, "clearAuth").mockImplementation(() => {});
  const send = vi.spyOn(ConvexReactClient.prototype, "mutation").mockResolvedValue(null);
  const act = vi.spyOn(ConvexReactClient.prototype, "action").mockResolvedValue("ran");
  const fetchToken: AuthTokenFetcher = (opts) => {
    const latest = setAuth.mock.lastCall?.[0];
    if (!latest) {
      throw new Error("expected setAuth to receive a token fetcher");
    }
    return latest(opts);
  };
  return makeResource({ act, clearAuth, convexClient, fetchToken, send }, () => {
    setAuth.mockRestore();
    clearAuth.mockRestore();
    send.mockRestore();
    act.mockRestore();
  });
}

test("a mutation made while an expired session refreshes is rejected instead of going out anonymously", async () => {
  using endpoint = tokenEndpointResource();
  using client = sessionClientResource();
  setClientToken(client.convexClient, "jwt-from-ssr");
  expect(await client.fetchToken({ forceRefreshToken: false })).toBe("jwt-from-ssr");

  // Convex refetches the token, but the session cookie has expired.
  const refreshing = client.fetchToken({ forceRefreshToken: true });
  const saving = client.convexClient.mutation(save, { notes: "Knee" });
  expect(client.send).not.toHaveBeenCalled();
  await endpoint.respond(null);
  expect(await refreshing).toBeNull();

  await expect(saving).rejects.toBeInstanceOf(SessionExpiredError);
  await expect(saving).rejects.toThrow(m.session_expired());
  await expect(client.convexClient.action(run, {})).rejects.toBeInstanceOf(SessionExpiredError);
  expect(client.send).not.toHaveBeenCalled();
  expect(client.act).not.toHaveBeenCalled();

  // Signing in again starts a new session.
  setClientToken(client.convexClient, "jwt-from-sign-in");
  await client.convexClient.mutation(save, { notes: "Knee" });
  expect(client.send).toHaveBeenCalledOnce();
});

test("a mutation made during a successful refresh waits for it, then goes out signed in", async () => {
  using endpoint = tokenEndpointResource();
  using client = sessionClientResource();
  setClientToken(client.convexClient, "jwt-from-ssr");
  expect(await client.fetchToken({ forceRefreshToken: false })).toBe("jwt-from-ssr");

  const refreshing = client.fetchToken({ forceRefreshToken: true });
  const saving = client.convexClient.mutation(save, { notes: "Knee" });
  expect(client.send).not.toHaveBeenCalled();
  await endpoint.respond("fresh-jwt");
  expect(await refreshing).toBe("fresh-jwt");
  await saving;

  expect(client.send).toHaveBeenCalledOnce();
  await expect(client.convexClient.action(run, {})).resolves.toBe("ran");
});

test("an anonymous visitor's calls still go out, and signing out after a lost session lets them", async () => {
  using endpoint = tokenEndpointResource();
  using client = sessionClientResource();

  // No session to lose: a 401 doesn't block anything.
  setClientToken(client.convexClient, null);
  const checking = client.fetchToken({ forceRefreshToken: false });
  const anonymous = client.convexClient.mutation(save, { notes: "" });
  await endpoint.respond(null);
  expect(await checking).toBeNull();
  await anonymous;
  expect(client.send).toHaveBeenCalledTimes(1);

  // A failed token request counts as no token.
  setClientToken(client.convexClient, "jwt");
  expect(await client.fetchToken({ forceRefreshToken: false })).toBe("jwt");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("offline");
    }),
  );
  await client.fetchToken({ forceRefreshToken: true });
  await expect(client.convexClient.mutation(save, { notes: "" })).rejects.toBeInstanceOf(
    SessionExpiredError,
  );

  client.convexClient.clearAuth();
  expect(client.clearAuth).toHaveBeenCalledOnce();
  await client.convexClient.mutation(save, { notes: "" });
  expect(client.send).toHaveBeenCalledTimes(2);
  // The endpoint stub is still in place for disposal.
  expect(endpoint).toBeTruthy();
});
