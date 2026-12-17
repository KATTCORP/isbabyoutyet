import { expect, test } from "vitest";

import { Route } from "@/routes/api/auth/$";
import { stubAuthServerResource } from "@/test/stubAuthServer";

type AuthHandler = (opts: { request: Request }) => Promise<Response>;

/** The route's handler for `method`, called as TanStack Start would. */
function handlerFor(method: "GET" | "POST"): AuthHandler {
  const handlers = Route.options.server?.handlers;
  // SAFETY: the route declares both handlers as plain functions; Start passes more
  // context than `request`, which they don't read.
  const handler = (handlers as Record<typeof method, AuthHandler> | undefined)?.[method];
  if (!handler) {
    throw new Error(`expected a ${method} handler`);
  }
  return handler;
}

test("Better Auth requests go to the Convex deployment's site, as the app's host", async () => {
  using server = stubAuthServerResource(() => Response.json({ session: null }));

  const response = await handlerFor("GET")({
    request: new Request("https://example.test/api/auth/get-session?disableRefresh=true", {
      headers: { cookie: "better-auth.session_token=abc" },
    }),
  });

  expect(await response.json()).toEqual({ session: null });
  expect(server.requests.map((request) => request.url)).toEqual([
    "https://example.invalid/api/auth/get-session?disableRefresh=true",
  ]);
  const init = server.fetchMock.mock.calls[0]?.[1];
  const headers = new Headers(init?.headers);
  expect(headers.get("cookie")).toBe("better-auth.session_token=abc");
  expect(headers.get("x-better-auth-forwarded-host")).toBe("example.test");
  expect(headers.get("x-better-auth-forwarded-proto")).toBe("https");
});

test("a sign-in is forwarded with its body, and redirects are left to the browser", async () => {
  using server = stubAuthServerResource(() => Response.json({ token: "session" }));

  await handlerFor("POST")({
    request: new Request("https://example.test/api/auth/sign-in/email", {
      body: JSON.stringify({ email: "sophie@example.com", password: "password123" }),
      headers: { "content-type": "application/json" },
      method: "POST",
    }),
  });

  const init = server.fetchMock.mock.calls[0]?.[1];
  expect(server.requests).toEqual([
    {
      body: { email: "sophie@example.com", password: "password123" },
      path: "/sign-in/email",
      url: "https://example.invalid/api/auth/sign-in/email",
    },
  ]);
  expect(init?.method).toBe("POST");
  expect(init?.redirect).toBe("manual");
});
