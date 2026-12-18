import { format } from "node:util";
import { convexTest } from "convex-test";
import {
  type JsonObject,
  type JsonValue,
  isJsonObjectValue,
  parseOptionalString,
} from "@workspace/runtime/json";
import { betterAuth } from "better-auth/minimal";
import { memoryAdapter } from "better-auth/adapters/memory";
import { expect, test, vi } from "vitest";
import { createAuth } from "./auth";
import { convexTokenInAuthResponse, cookieHeaderFromSetCookie } from "./authConvexToken";
import { parseConvexTokenFromAuthResponse } from "../src/convexToken";
import schema from "./schema";
import { modules, registerComponents } from "./test.setup";

const COMPACT_JWT = /^[\w-]+\.[\w-]+\.[\w-]+$/;

test("cookieHeaderFromSetCookie echoes each cookie's name=value and skips expired ones", () => {
  const headers = new Headers();
  headers.append(
    "set-cookie",
    "__Secure-better-auth.session_token=abc.def; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax",
  );
  headers.append("set-cookie", "__Secure-better-auth.convex_jwt=; Max-Age=0; Path=/");
  headers.append("set-cookie", "theme=dark");
  expect(cookieHeaderFromSetCookie(headers)).toBe(
    "__Secure-better-auth.session_token=abc.def; theme=dark",
  );
  expect(cookieHeaderFromSetCookie(new Headers())).toBeNull();
  expect(cookieHeaderFromSetCookie(undefined)).toBeNull();
});

test("parseConvexTokenFromAuthResponse only accepts a string token", () => {
  expect(parseConvexTokenFromAuthResponse({ convexToken: "a.b.c", user: {} })).toBe("a.b.c");
  expect(parseConvexTokenFromAuthResponse({ convexToken: 42 })).toBeNull();
  expect(parseConvexTokenFromAuthResponse({ user: {} })).toBeNull();
  expect(parseConvexTokenFromAuthResponse(null)).toBeNull();
});

type SessionClaims = { sessionId: string | null; sub: string | null };

/** The session claims of a compact JWT, decoded without verifying it. */
function sessionClaims(token: string | null): SessionClaims {
  const payload = token?.split(".")[1] ?? "";
  const parsed: JsonValue = JSON.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/")));
  // Typed as a plain object, so `sub` isn't read as `String.prototype.sub`.
  const claims: JsonObject = isJsonObjectValue(parsed) ? parsed : {};
  return {
    sessionId: parseOptionalString(claims["sessionId"]),
    sub: parseOptionalString(claims["sub"]),
  };
}

test("convex-token-in-auth-response is the last plugin, so the session it signs for is final", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  const lastPluginId = await t.run(async (ctx) => createAuth(ctx).options.plugins.at(-1)?.id);
  expect(lastPluginId).toBe("convex-token-in-auth-response");
});

test("email sign-up and sign-in responses carry a Convex JWT for the new session", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);

  const signUp = await t.run(async (ctx) => {
    const auth = createAuth(ctx);
    const result = await auth.api.signUpEmail({
      body: { email: "ada@example.com", name: "Ada", password: "password123" },
    });
    const found = await (await auth.$context).internalAdapter.findSession(result.token ?? "");
    return { found, token: parseConvexTokenFromAuthResponse(result) };
  });
  expect(signUp.token).toMatch(COMPACT_JWT);
  expect(sessionClaims(signUp.token)).toEqual({
    sessionId: signUp.found?.session.id,
    sub: signUp.found?.user.id,
  });

  const signIn = await t.run(async (ctx) => {
    const auth = createAuth(ctx);
    const result = await auth.api.signInEmail({
      body: { email: "ada@example.com", password: "password123" },
    });
    const found = await (await auth.$context).internalAdapter.findSession(result.token);
    return { found, token: parseConvexTokenFromAuthResponse(result) };
  });
  expect(signIn.token).toMatch(COMPACT_JWT);
  expect(signIn.found?.session.id).not.toBe(signUp.found?.session.id);
  expect(sessionClaims(signIn.token)).toEqual({
    sessionId: signIn.found?.session.id,
    sub: signUp.found?.user.id,
  });
});

test("a wrong password gets no Convex JWT", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);

  const response = await t.run(async (ctx) => {
    const auth = createAuth(ctx);
    await auth.api.signUpEmail({
      body: { email: "ada@example.com", name: "Ada", password: "password123" },
    });
    const signIn = await auth.api.signInEmail({
      asResponse: true,
      body: { email: "ada@example.com", password: "wrong-password" },
    });
    return { body: await signIn.json(), status: signIn.status };
  });
  expect(response.status).toBe(401);
  expect(parseConvexTokenFromAuthResponse(response.body)).toBeNull();
});

test("a token that fails to mint is logged without the cookie, and sign-up still succeeds", async () => {
  using consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const sentCookies: Array<string> = [];
  const auth = betterAuth({
    baseURL: "http://localhost:3000",
    database: memoryAdapter({ account: [], session: [], user: [], verification: [] }),
    emailAndPassword: { enabled: true },
    plugins: [
      convexTokenInAuthResponse({
        mintToken: (headers) => {
          const cookie = headers.get("cookie") ?? "";
          sentCookies.push(cookie);
          // Like a Convex validation error, the message quotes the cookie;
          // the error also carries the headers.
          return Promise.reject(
            Object.assign(new Error(`token endpoint down. Value: "${cookie}"`), {
              cookie,
              headers,
            }),
          );
        },
      }),
    ],
  });

  const result = await auth.api.signUpEmail({
    body: { email: "ada@example.com", name: "Ada", password: "password123" },
  });

  expect(result.user.email).toBe("ada@example.com");
  expect(parseConvexTokenFromAuthResponse(result)).toBeNull();
  expect(consoleError).toHaveBeenCalledOnce();
  const logged = consoleError.mock.calls.map((call) => format(...call)).join("\n");
  expect(logged).toContain("Error: token endpoint down");
  expect(logged).toContain("[redacted]");
  expect(result.token).toBeTruthy();
  expect(logged).not.toContain(result.token);
  const cookieValues = sentCookies
    .flatMap((cookie) => cookie.split("; "))
    .map((pair) => pair.split("=")[1] ?? "");
  expect(cookieValues.length).toBeGreaterThan(0);
  for (const value of cookieValues) {
    expect(value).not.toBe("");
    expect(logged).not.toContain(value);
  }
});
