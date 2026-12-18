import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { createAuth, resolveAuthBaseUrl, sendAuthResetPassword } from "./auth";
import { api, components, internal } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  modules,
  registerComponents,
  sessionIdentity,
  signUpTestUser,
  signedInUser,
  TEST_PASSWORD,
} from "./test.setup";
import { cookieHeaderFromSetCookie } from "./authConvexToken";

async function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

function withoutVercelEnv() {
  const previousVercelEnv = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  return makeResource({}, () => {
    if (previousVercelEnv === undefined) {
      delete process.env.VERCEL_ENV;
    } else {
      process.env.VERCEL_ENV = previousVercelEnv;
    }
  });
}

test("auth base URL prefers the web origin after preview env sync", () => {
  expect(resolveAuthBaseUrl("https://preview.example", "https://convex.example")).toBe(
    "https://preview.example",
  );
});

test("auth base URL falls back to the Convex origin during preview bootstrap", () => {
  expect(resolveAuthBaseUrl(undefined, "https://convex.example")).toBe("https://convex.example");
});

test("sendAuthResetPassword rejects query and mutation contexts", async () => {
  const t = await setup();
  await expect(
    t.run(async (ctx) => {
      await sendAuthResetPassword(ctx, {
        url: "https://strongbysofie.katt.dev/auth/reset-password?token=abc",
        user: { email: "sofie@example.com", id: "missing-user" },
      });
    }),
  ).rejects.toThrow("Action context required");
});

test("sendAuthResetPassword delivers through Convex env from an action ctx", async () => {
  await using _env = withoutVercelEnv();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    log.mockRestore();
  });

  const t = await setup();
  await t.action(async (ctx) => {
    await sendAuthResetPassword(ctx, {
      url: "https://strongbysofie.katt.dev/auth/reset-password?token=abc",
      user: { email: "sofie@example.com", id: "missing-user" },
    });
  });

  expect(log).toHaveBeenCalledWith(
    "email.skipped_local_delivery",
    expect.objectContaining({
      to: "sofie@example.com",
    }),
  );
  expect(log).toHaveBeenCalledWith("https://strongbysofie.katt.dev/auth/reset-password?token=abc");
});

test("createAuth sendResetPassword uses the action-only delivery helper", async () => {
  await using _env = withoutVercelEnv();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    log.mockRestore();
  });

  const t = await setup();
  await t.action(async (ctx) => {
    const auth = createAuth(ctx);
    const sendResetPassword = auth.options.emailAndPassword?.sendResetPassword;
    if (sendResetPassword === undefined) {
      throw new Error("expected sendResetPassword");
    }

    await sendResetPassword({
      token: "abc",
      url: "https://strongbysofie.katt.dev/auth/reset-password?token=abc",
      user: {
        createdAt: new Date(0),
        email: "sofie@example.com",
        emailVerified: false,
        id: "user_1",
        name: "Sofie",
        updatedAt: new Date(0),
      },
    });
  });

  expect(log).toHaveBeenCalledWith(
    "email.skipped_local_delivery",
    expect.objectContaining({
      to: "sofie@example.com",
    }),
  );
  expect(log).toHaveBeenCalledWith("https://strongbysofie.katt.dev/auth/reset-password?token=abc");
});

test("createAuth leaves Better Auth change-email off so profile updates skip mail", async () => {
  const t = await setup();
  await t.action(async (ctx) => {
    const auth = createAuth(ctx);
    expect(auth.options.user?.changeEmail).toEqual({ enabled: false });
    expect(auth.options.emailAndPassword?.requireEmailVerification).toBe(false);
    expect(auth.options.emailAndPassword?.onPasswordReset).toEqual(expect.any(Function));
  });
});

async function findAuthUser(t: Awaited<ReturnType<typeof setup>>, userId: string) {
  return await t.query(components.betterAuth.adapter.findOne, {
    model: "user",
    where: [{ field: "_id", value: userId }],
  });
}

/** What Better Auth runs once someone has set a new password from the reset email. */
async function completePasswordReset(
  t: Awaited<ReturnType<typeof setup>>,
  user: { email: string; userId: string },
) {
  await t.action(async (ctx) => {
    const auth = createAuth(ctx);
    const onPasswordReset = auth.options.emailAndPassword?.onPasswordReset;
    if (onPasswordReset === undefined) {
      throw new Error("expected onPasswordReset");
    }
    await onPasswordReset({
      user: {
        createdAt: new Date(0),
        email: user.email,
        emailVerified: false,
        id: user.userId,
        name: "Ada",
        updatedAt: new Date(0),
      },
    });
  });
}

test("completing a password reset marks the account email verified", async () => {
  const t = await setup();
  const signedUp = await signUpTestUser(t, {
    email: "ada@example.com",
    headers: null,
    name: "Ada",
  });
  const userId = signedUp.user.id;
  await t.run(async (ctx) => {
    await ctx.runMutation(components.betterAuth.adapter.updateOne, {
      input: {
        model: "user",
        update: { emailVerified: false },
        where: [{ field: "_id", value: userId }],
      },
    });
  });

  await completePasswordReset(t, { email: "ada@example.com", userId });

  expect(await findAuthUser(t, userId)).toMatchObject({
    email: "ada@example.com",
    emailVerified: true,
  });
});

test("completing a password reset revokes the account's MCP API keys, and only its own", async () => {
  const t = await setup();
  const signedUp = await signUpTestUser(t, {
    email: "sofie@example.com",
    headers: null,
    name: "Sofie",
  });
  const userId = signedUp.user.id;
  await t.run(async (ctx) => {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) {
      throw new Error("expected a sign-up profile");
    }
    await ctx.db.patch("userProfiles", profile._id, { isAdmin: true });
  });
  const sofie = t.withIdentity(await sessionIdentity(t, signedUp));
  const forever = await sofie.mutation(api.mcpTokens.create, { lifetimeDays: null, name: "Okänd" });
  const monthly = await sofie.mutation(api.mcpTokens.create, { lifetimeDays: 30, name: "Claude" });
  const retired = await sofie.mutation(api.mcpTokens.create, { lifetimeDays: 90, name: "Gammal" });
  await sofie.mutation(api.mcpTokens.revoke, { id: retired.id });
  const retiredAt = (await t.run(async (ctx) => await ctx.db.get("mcpTokens", retired.id)))
    ?.revokedAt;
  const other = await signedInUser(t, { email: "alex@example.com", isAdmin: true });
  const othersKey = await other.mutation(api.mcpTokens.create, { lifetimeDays: 90, name: "Alex" });

  await completePasswordReset(t, { email: "sofie@example.com", userId });

  for (const made of [forever, monthly]) {
    expect(await t.mutation(api.mcp.authenticate, { token: made.token })).toEqual({
      status: "unauthorized",
    });
  }
  const listed = await sofie.query(api.mcpTokens.list, {});
  expect(listed?.map((token) => token.revokedAt)).toEqual([
    retiredAt,
    expect.any(Number),
    expect.any(Number),
  ]);
  expect(await t.mutation(api.mcp.authenticate, { token: othersKey.token })).toEqual({
    status: "ok",
  });
});

test("changing the password signs every other session out and revokes the account's MCP API keys", async () => {
  const t = await setup();
  const owner = await t.run(async (ctx) => {
    const signedUp = await createAuth(ctx).api.signUpEmail({
      body: { email: "sofie@example.com", name: "Sofie", password: TEST_PASSWORD },
      returnHeaders: true,
    });
    return {
      cookie: cookieHeaderFromSetCookie(signedUp.headers) ?? "",
      userId: signedUp.response.user.id,
    };
  });
  const userId = owner.userId;
  await t.run(async (ctx) => {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) {
      throw new Error("expected a sign-up profile");
    }
    await ctx.db.patch("userProfiles", profile._id, { isAdmin: true });
  });
  // Whoever else knows the password, signed in elsewhere.
  const intruderSignIn = await t.run(
    async (ctx) =>
      await createAuth(ctx).api.signInEmail({
        body: { email: "sofie@example.com", password: TEST_PASSWORD },
      }),
  );
  const intruder = t.withIdentity(await sessionIdentity(t, intruderSignIn));
  const planted = await intruder.mutation(api.mcpTokens.create, {
    lifetimeDays: null,
    name: "Okänd",
  });

  const changed = await t.run(
    async (ctx) =>
      await createAuth(ctx).api.changePassword({
        body: {
          currentPassword: TEST_PASSWORD,
          newPassword: "a-new-password-456",
          revokeOtherSessions: false,
        },
        headers: new Headers({ cookie: owner.cookie }),
      }),
  );

  expect(changed.token).toEqual(expect.any(String));
  expect(await t.mutation(api.mcp.authenticate, { token: planted.token })).toEqual({
    status: "unauthorized",
  });
  await expect(
    intruder.mutation(api.mcpTokens.create, { lifetimeDays: null, name: "Igen" }),
  ).rejects.toThrow("Not authenticated");
  const owned = t.withIdentity(
    await sessionIdentity(t, { token: changed.token, user: { id: userId } }),
  );
  await expect(
    owned.mutation(api.mcpTokens.create, { lifetimeDays: 30, name: "Claude" }),
  ).resolves.toMatchObject({ expiresAt: expect.any(Number) });
});

test("a password reset of an account without a profile revokes nothing", async () => {
  const t = await setup();
  expect(
    await t.mutation(internal.mcpTokens.revokeAllForAuthUser, { userId: "no-such-user" }),
  ).toBe(0);
});
