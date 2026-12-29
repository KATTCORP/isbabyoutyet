import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { CLIENT_IP_HEADER, signClientIp } from "../src/clientIp";
import { createAuth } from "./auth";
import schema from "./schema";
import { modules, registerComponents } from "./test.setup";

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
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  const headers = async (ip: string) =>
    new Headers({ ...CONVEX_BACKEND_IP, [CLIENT_IP_HEADER]: await signClientIp({ ip, secret }) });

  await t.fetch("/api/auth/get-session", { headers: await headers("198.51.100.1") });
  await t.fetch("/api/auth/get-session", { headers: await headers("198.51.100.2") });
  // Nobody signed this one.
  await t.fetch("/api/auth/get-session", {
    headers: { ...CONVEX_BACKEND_IP, [CLIENT_IP_HEADER]: "198.51.100.3 00" },
  });

  expect((await rateLimitKeys(t)).toSorted()).toEqual([
    "198.51.100.1|/get-session",
    "198.51.100.2|/get-session",
    "203.0.113.7|/get-session",
  ]);
});
