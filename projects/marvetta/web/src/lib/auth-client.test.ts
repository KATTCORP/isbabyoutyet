// @vitest-environment jsdom
import { getData, setData } from "@raf-query/react";
import { convexQuery } from "@workspace/convex-query";
import { makeFunctionReference } from "convex/server";
import { expect, test, vi } from "vitest";
import { api } from "@marvetta/backend/convex/_generated/api";
import { makeResource } from "@marvetta/backend/convex/test.resource";
import { INVALID_INVITE_CODE } from "@marvetta/backend/src/coachInvite";
import { TIME_ZONE_HINT_HEADER } from "@marvetta/backend/src/timeZone";

import {
  authErrorMessage,
  getBrowserAuthHeaders,
  SETTLED_ME_WAIT_MS,
  setClientAnonymous,
  setClientToken,
  signInThenGo,
  signUpThenGo,
} from "@/lib/auth-client";
import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { localeCookieResource } from "@/test/renderApp";
import { authError, stubAuthServerResource } from "@/test/stubAuthServer";

type AuthClientError = Parameters<typeof authErrorMessage>[0]["error"];

test("known Better Auth errors read as catalog messages; others get the fallback", () => {
  const fallback = "fallback";
  const messageFor = (error: AuthClientError) => authErrorMessage({ error, fallback });

  expect(messageFor({ code: INVALID_INVITE_CODE, status: 403 })).toBe(m.auth_error_invite_code());
  expect(messageFor({ code: "INVALID_EMAIL_OR_PASSWORD", status: 401 })).toBe(
    m.auth_error_credentials(),
  );
  expect(messageFor({ code: "USER_ALREADY_EXISTS", status: 422 })).toBe(m.auth_error_email_taken());
  expect(messageFor({ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", status: 422 })).toBe(
    m.auth_error_email_taken(),
  );
  expect(messageFor({ code: "PASSWORD_TOO_SHORT", status: 400 })).toBe(
    m.validation_password_too_short(),
  );
  expect(messageFor({ code: "INVALID_TOKEN", status: 400 })).toBe(m.reset_link_invalid());
  // Rate limiting wins over whatever code comes with it.
  expect(messageFor({ code: INVALID_INVITE_CODE, status: 429 })).toBe(m.auth_error_rate_limited());
  expect(messageFor({ code: "SOMETHING_ELSE", status: 500 })).toBe(fallback);
  expect(messageFor({ code: undefined, status: 500 })).toBe(fallback);
});

test("a rejected invite code reads in the coach's language", async () => {
  const error: AuthClientError = { code: INVALID_INVITE_CODE, status: 403 };

  expect(authErrorMessage({ error, fallback: "" })).toBe("That invite code isn't valid.");
  using _sv = localeCookieResource("sv");
  // Paraglide caches the cookie it read until the next microtask.
  await Promise.resolve();
  expect(authErrorMessage({ error, fallback: "" })).toBe("Inbjudningskoden är inte giltig.");
});

test("auth requests carry the browser's time zone", () => {
  expect(getBrowserAuthHeaders()).toStrictEqual({
    [TIME_ZONE_HINT_HEADER]: expect.any(String),
  });
});

test("auth requests go without a time zone when the browser can't tell", () => {
  const dateTimeFormat = vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => {
    throw new RangeError("no time zone data");
  });
  using _restore = makeResource({}, () => {
    dateTimeFormat.mockRestore();
  });

  expect(getBrowserAuthHeaders()).toStrictEqual({});
});

test("sign-up sends the invite code in the body and reports a rejected one", async () => {
  using server = stubAuthServerResource(() => authError(INVALID_INVITE_CODE, 403));
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  const navigate = vi.fn<() => void>();

  await expect(
    signUpThenGo(
      {
        email: "sophie@example.com",
        inviteCode: "wrong-code",
        name: "Sophie",
        password: "password123",
      },
      { convexClient: session.convexClient, navigate, queryClient: session.queryClient },
    ),
  ).rejects.toThrow(m.auth_error_invite_code());

  expect(server.requests).toStrictEqual([
    {
      body: {
        email: "sophie@example.com",
        inviteCode: "wrong-code",
        name: "Sophie",
        password: "password123",
      },
      path: "/sign-up/email",
      url: "https://example.test/api/auth/sign-up/email",
    },
  ]);
  expect(navigate).not.toHaveBeenCalled();
});

test("signing in drops every cached query but the coach's own", async () => {
  using _server = stubAuthServerResource(() => Response.json({ convexToken: "jwt" }));
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  // Something the signed-out visitor had cached, which must not leak into the session.
  const otherQuery = convexQuery(
    makeFunctionReference<"query", { slug: string }, string>("studio:get"),
  );
  setData(session.queryClient, otherQuery, { slug: "sophie" }, "visitor's view");
  const navigate = vi.fn<() => void>();

  await signInThenGo(
    { email: "sophie@example.com", password: "password123" },
    { convexClient: session.convexClient, navigate, queryClient: session.queryClient },
  );

  expect(navigate).toHaveBeenCalledOnce();
  expect(getData(session.queryClient, convexQuery(api.profile.get), {})).toEqual(SOPHIE);
  expect(getData(session.queryClient, otherQuery, { slug: "sophie" })).toBeUndefined();
});

test("a stuck websocket can't hold sign-in forever: it navigates after the wait", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  // No JWT in the response and none from `/convex/token`: Convex never sees the coach.
  using _server = stubAuthServerResource((request) =>
    request.path === "/convex/token" ? authError("UNAUTHORIZED", 401) : Response.json({}),
  );
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  const navigate = vi.fn<() => void>();

  const signingIn = signInThenGo(
    { email: "sophie@example.com", password: "password123" },
    { convexClient: session.convexClient, navigate, queryClient: session.queryClient },
  );
  await vi.waitFor(() => {
    expect(session.setAuth).toHaveBeenCalledOnce();
  });
  expect(navigate).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(SETTLED_ME_WAIT_MS);
  await signingIn;

  expect(navigate).toHaveBeenCalledOnce();
  expect(session.session.signedIn).toBe(false);
});

/** The token fetcher the latest `setAuth` call handed Convex. */
function lastTokenFetcher(session: ReturnType<typeof fakeConvexSessionResource>) {
  const fetchToken = session.setAuth.mock.lastCall?.[0];
  if (!fetchToken) {
    throw new Error("expected setAuth to receive a token fetcher");
  }
  return fetchToken;
}

test("a known JWT authenticates Convex at once; refreshes ask the auth server", async () => {
  using server = stubAuthServerResource(() => Response.json({ token: "fresh-jwt" }));
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });

  setClientToken(session.convexClient, "jwt-from-ssr");
  const fetchToken = lastTokenFetcher(session);

  expect(await fetchToken({ forceRefreshToken: false })).toBe("jwt-from-ssr");
  expect(server.requests).toEqual([]);
  expect(await fetchToken({ forceRefreshToken: true })).toBe("fresh-jwt");
  expect(server.requests.map((request) => request.path)).toEqual(["/convex/token"]);
  // The refreshed token is the one Convex gets next time.
  expect(await fetchToken({ forceRefreshToken: false })).toBe("fresh-jwt");
});

test("without a session, or without a network, the token is null", async () => {
  using server = stubAuthServerResource(() => authError("UNAUTHORIZED", 401));
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });

  setClientToken(session.convexClient, null);
  const fetchToken = lastTokenFetcher(session);

  expect(await fetchToken({ forceRefreshToken: false })).toBeNull();
  server.fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  expect(await fetchToken({ forceRefreshToken: true })).toBeNull();
});

test("an anonymous visitor answers Convex's token checks without asking the auth server", async () => {
  using server = stubAuthServerResource(() => Response.json({ token: "unexpected" }));
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });

  setClientAnonymous(session.convexClient);
  const fetchToken = lastTokenFetcher(session);

  // Convex asks once, then once more with a forced refresh, before it sends anything.
  expect(await fetchToken({ forceRefreshToken: false })).toBeNull();
  expect(await fetchToken({ forceRefreshToken: true })).toBeNull();
  expect(server.requests).toEqual([]);
});
