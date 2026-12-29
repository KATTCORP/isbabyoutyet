import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { CLIENT_IP_HEADER, signClientIp } from "../src/clientIp";
import { createAuth } from "./auth";
import schema from "./schema";
import { addSigningKey, modules, registerComponents } from "./test.setup";

/** The Convex backend fetches every JWKS from one address (RFC 5737 documentation IP). */
const CONVEX_BACKEND_IP: HeadersInit = { "x-forwarded-for": "203.0.113.7" };

async function rateLimitKeys(t: ReturnType<typeof convexTest>) {
  return await t.run(async (ctx) => {
    const authContext = await createAuth(ctx).$context;
    const rows = await authContext.adapter.findMany<{ key: string }>({ model: "rateLimit" });
    return rows.map((row) => row.key);
  });
}

test("Convex's JWKS and OpenID discovery fetches are not rate-limited (PERSONAL-ISBABYOUTYET-C/D/E)", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);

  const responses = await Promise.all([
    t.fetch("/api/auth/convex/jwks", { headers: CONVEX_BACKEND_IP }),
    t.fetch("/api/auth/convex/jwks", { headers: CONVEX_BACKEND_IP }),
    t.fetch("/api/auth/convex/.well-known/openid-configuration", { headers: CONVEX_BACKEND_IP }),
  ]);

  expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
  expect(await rateLimitKeys(t)).toEqual([]);
});

test("other auth endpoints are still rate-limited", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);

  await t.fetch("/api/auth/get-session", { headers: CONVEX_BACKEND_IP });

  expect(await rateLimitKeys(t)).toEqual([expect.stringContaining("/get-session")]);
});

test("a visitor behind the web app on Workers has a limit of their own", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  const secret = process.env.WEB_BACKEND_SECRET ?? "";
  const headers = async (ip: string) =>
    new Headers({ ...CONVEX_BACKEND_IP, [CLIENT_IP_HEADER]: await signClientIp({ ip, secret }) });

  await t.fetch("/api/auth/get-session", { headers: await headers("198.51.100.1") });
  await t.fetch("/api/auth/get-session", { headers: await headers("198.51.100.2") });

  expect((await rateLimitKeys(t)).toSorted()).toEqual([
    "198.51.100.1|/get-session",
    "198.51.100.2|/get-session",
  ]);
});

test("an address nobody signed counts for nothing, and is reported without it", async () => {
  using error = vi.spyOn(console, "error").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);

  await t.fetch("/api/auth/get-session", { headers: CONVEX_BACKEND_IP });
  expect(error).not.toHaveBeenCalled();
  await t.fetch("/api/auth/get-session", {
    headers: { ...CONVEX_BACKEND_IP, [CLIENT_IP_HEADER]: "198.51.100.3 00" },
  });

  expect(await rateLimitKeys(t)).toEqual(["203.0.113.7|/get-session"]);
  expect(error).toHaveBeenCalledTimes(1);
  expect(error.mock.calls.join(" ")).toMatch(
    /^auth\.client_ip_not_verified: (?!.*198\.51\.100\.3)/,
  );
});

test("WEB_BACKEND_SECRET signs addresses, and the session secret does not", async () => {
  vi.stubEnv("WEB_BACKEND_SECRET", "web-backend-secret");
  using _env = {
    [Symbol.dispose]: () => {
      vi.unstubAllEnvs();
    },
  } satisfies Disposable;
  using error = vi.spyOn(console, "error").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);

  for (const [ip, secret] of [
    ["198.51.100.1", "web-backend-secret"],
    ["198.51.100.2", process.env.BETTER_AUTH_SECRET ?? ""],
  ] as const) {
    await t.fetch("/api/auth/get-session", {
      headers: { ...CONVEX_BACKEND_IP, [CLIENT_IP_HEADER]: await signClientIp({ ip, secret }) },
    });
  }

  expect((await rateLimitKeys(t)).toSorted()).toEqual([
    "198.51.100.1|/get-session",
    "203.0.113.7|/get-session",
  ]);
  expect(error).toHaveBeenCalledTimes(1);
});

test("a session doesn't keep the visitor's address", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await addSigningKey(t);
  const secret = process.env.WEB_BACKEND_SECRET ?? "";

  const response = await t.fetch("/api/auth/sign-up/email", {
    body: JSON.stringify({ email: "a@example.com", name: "A", password: "password" }),
    headers: {
      [CLIENT_IP_HEADER]: await signClientIp({ ip: "198.51.100.1", secret }),
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
    },
    method: "POST",
  });

  expect(response.status).toBe(200);
  const sessions = await t.run(async (ctx) => {
    const authContext = await createAuth(ctx).$context;
    return await authContext.adapter.findMany<{ ipAddress: string }>({ model: "session" });
  });
  expect(sessions.map((session) => session.ipAddress)).toEqual([""]);
  expect(await rateLimitKeys(t)).toEqual(["198.51.100.1|/sign-up/email"]);
});
