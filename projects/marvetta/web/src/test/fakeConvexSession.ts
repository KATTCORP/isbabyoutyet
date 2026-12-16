import type { ConvexReactClient } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { vi } from "vitest";
import type { api } from "@marvetta/backend/convex/_generated/api";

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

/**
 * An in-memory Convex backend with one coach, `profile`, and the browser
 * client the auth flows drive. `profile.get` answers `profile` while the
 * client holds a token and `null` otherwise. Like `ConvexReactClient`,
 * `setAuth` asks its token fetcher, and both `setAuth` and `clearAuth`
 * re-run the live queries with the new identity.
 */
export function fakeConvexSessionResource(opts: { profile: Profile; signedIn: boolean }) {
  const session: FakeSessionState = { signedIn: opts.signedIn };
  const stub = stubQueryClientResource(async () => (session.signedIn ? opts.profile : null));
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
  return Object.assign(stub, { clearAuth, convexClient, session, setAuth });
}

export type FakeConvexSession = ReturnType<typeof fakeConvexSessionResource>;
