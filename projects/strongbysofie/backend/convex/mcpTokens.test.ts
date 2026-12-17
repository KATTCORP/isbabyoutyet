import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import type { FunctionArgs } from "convex/server";
import { expect, test } from "vitest";
import { hashMcpToken, isMcpToken } from "../src/mcpTokens";
import { api, components } from "./_generated/api";
import type { McpCall } from "./mcp";
import type { McpTokenRejection } from "./mcpTokens";
import schema from "./schema";
import { modules, registerComponents, signedInIdentity, signedInUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

type TokenArgs = FunctionArgs<typeof api.mcpTokens.create>;

const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

function tokenArgs(overrides: Partial<TokenArgs>): TokenArgs {
  return { lifetimeDays: 90, name: "Claude på min dator", ...overrides };
}

async function rejectionOf(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (!(rejected instanceof ConvexError)) {
    throw new Error(`expected a ConvexError, got ${String(rejected)}`);
  }
  // SAFETY: mcpTokens.ts throws only `McpTokenRejection` data from `create`.
  return rejected.data as McpTokenRejection;
}

test("a new token is answered once; only its hash and first characters are stored", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  const made = await admin.mutation(api.mcpTokens.create, tokenArgs({ name: "  Claude  " }));

  expect(isMcpToken(made.token)).toBe(true);
  expect(made.prefix).toBe(made.token.slice(0, 12));
  const stored = await t.run(async (ctx) => await ctx.db.get("mcpTokens", made.id));
  expect(stored).toMatchObject({
    lastUsedAt: null,
    name: "Claude",
    prefix: made.prefix,
    revokedAt: null,
    tokenHash: await hashMcpToken(made.token),
  });
  expect(JSON.stringify(stored)).not.toContain(made.token);
  expect(made.expiresAt).toBe((stored?.createdAt ?? 0) + NINETY_DAYS);

  const listed = await admin.query(api.mcpTokens.list, {});
  expect(listed).toEqual([
    {
      createdAt: stored?.createdAt,
      expiresAt: made.expiresAt,
      id: made.id,
      lastUsedAt: null,
      name: "Claude",
      prefix: made.prefix,
      revokedAt: null,
    },
  ]);
  expect(JSON.stringify(listed)).not.toContain(made.token);
});

test("a token may last 30, 90 or 365 days, or never expire", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  const forever = await admin.mutation(api.mcpTokens.create, tokenArgs({ lifetimeDays: null }));
  const month = await admin.mutation(api.mcpTokens.create, tokenArgs({ lifetimeDays: 30 }));

  expect(forever.expiresAt).toBeNull();
  expect(month.expiresAt).toBeGreaterThan(Date.now());
});

test("a token needs a name of at most 60 characters", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  for (const name of ["", "   ", "x".repeat(61)]) {
    expect(await rejectionOf(admin.mutation(api.mcpTokens.create, tokenArgs({ name })))).toEqual({
      code: "TOKEN_REJECTED",
      problem: "NAME_INVALID",
    });
  }
});

test("an admin may have ten tokens that work; revoking one makes room", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const made = [];
  for (let index = 0; index < 10; index++) {
    made.push(await admin.mutation(api.mcpTokens.create, tokenArgs({ name: `Nyckel ${index}` })));
  }

  expect(await rejectionOf(admin.mutation(api.mcpTokens.create, tokenArgs({})))).toEqual({
    code: "TOKEN_REJECTED",
    problem: "TOO_MANY_TOKENS",
  });
  const first = made[0];
  if (!first) {
    throw new Error("expected tokens");
  }
  await admin.mutation(api.mcpTokens.revoke, { id: first.id });
  await expect(admin.mutation(api.mcpTokens.create, tokenArgs({}))).resolves.toMatchObject({
    prefix: expect.stringMatching(/^sbs_mcp_/),
  });
});

test("only admins make, list and revoke tokens, and only their own", async () => {
  const t = setup();
  const sofie = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const coAdmin = await signedInUser(t, { email: "co-admin@example.com", isAdmin: true });
  const visitor = await signedInUser(t, { email: "anna@example.com", isAdmin: false });
  const made = await sofie.mutation(api.mcpTokens.create, tokenArgs({}));

  await expect(t.mutation(api.mcpTokens.create, tokenArgs({}))).rejects.toThrow(
    "Not authenticated",
  );
  await expect(visitor.mutation(api.mcpTokens.create, tokenArgs({}))).rejects.toThrow(
    "Not authorized",
  );
  await expect(visitor.mutation(api.mcpTokens.revoke, { id: made.id })).rejects.toThrow(
    "Not authorized",
  );
  for (const caller of [t, visitor]) {
    expect(await caller.query(api.mcpTokens.list, {})).toBeNull();
    expect(await caller.query(api.mcpTokens.recentCalls, {})).toBeNull();
  }
  expect(await coAdmin.query(api.mcpTokens.list, {})).toEqual([]);
  await expect(coAdmin.mutation(api.mcpTokens.revoke, { id: made.id })).rejects.toMatchObject({
    data: { code: "TOKEN_NOT_FOUND" },
  });
  expect(await t.mutation(api.mcp.authenticate, { token: made.token })).toEqual({ status: "ok" });
});

test("a JWT whose session is gone (a password reset deleted it) can't make a key", async () => {
  const t = setup();
  const identity = await signedInIdentity(t, { email: "sofie@example.com", isAdmin: true });
  const stale = t.withIdentity(identity);
  const made = await stale.mutation(api.mcpTokens.create, tokenArgs({}));

  await t.mutation(components.betterAuth.adapter.deleteMany, {
    input: { model: "session", where: [{ field: "userId", value: identity.subject }] },
    paginationOpts: { cursor: null, numItems: 10 },
  });

  await expect(
    stale.mutation(api.mcpTokens.create, tokenArgs({ lifetimeDays: null })),
  ).rejects.toThrow("Not authenticated");
  await expect(stale.mutation(api.mcpTokens.revoke, { id: made.id })).rejects.toThrow(
    "Not authenticated",
  );
  expect(await stale.query(api.mcpTokens.list, {})).toBeNull();
  const withoutSession = t.withIdentity({ subject: identity.subject });
  await expect(withoutSession.mutation(api.mcpTokens.create, tokenArgs({}))).rejects.toThrow(
    "Not authenticated",
  );
  const tokens = await t.run(async (ctx) => await ctx.db.query("mcpTokens").collect());
  expect(tokens.map((token) => token._id)).toEqual([made.id]);
});

test("a JWT naming an expired session, or another user's, can't make a key", async () => {
  const t = setup();
  const sofie = await signedInIdentity(t, { email: "sofie@example.com", isAdmin: true });
  const other = await signedInIdentity(t, { email: "alex@example.com", isAdmin: true });

  const borrowed = t.withIdentity({ sessionId: other.sessionId, subject: sofie.subject });
  await expect(borrowed.mutation(api.mcpTokens.create, tokenArgs({}))).rejects.toThrow(
    "Not authenticated",
  );

  await t.mutation(components.betterAuth.adapter.updateOne, {
    input: {
      model: "session",
      update: { expiresAt: Date.now() - 1000 },
      where: [{ field: "_id", value: sofie.sessionId }],
    },
  });
  await expect(t.withIdentity(sofie).mutation(api.mcpTokens.create, tokenArgs({}))).rejects.toThrow(
    "Not authenticated",
  );
  expect(await t.withIdentity(sofie).query(api.mcpTokens.list, {})).toBeNull();
  await expect(
    t.withIdentity(other).mutation(api.mcpTokens.create, tokenArgs({})),
  ).resolves.toMatchObject({ prefix: expect.any(String) });
});

test("revoking a revoked token keeps when it was revoked", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const made = await admin.mutation(api.mcpTokens.create, tokenArgs({}));

  await admin.mutation(api.mcpTokens.revoke, { id: made.id });
  const revokedAt = (await admin.query(api.mcpTokens.list, {}))?.[0]?.revokedAt;
  await admin.mutation(api.mcpTokens.revoke, { id: made.id });

  expect(revokedAt).toEqual(expect.any(Number));
  expect((await admin.query(api.mcpTokens.list, {}))?.[0]?.revokedAt).toBe(revokedAt);
});

test("each admin sees their own tokens' calls, with deleted courses unnamed", async () => {
  const t = setup();
  const sofie = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const coAdmin = await signedInUser(t, { email: "co-admin@example.com", isAdmin: true });
  const made = await sofie.mutation(api.mcpTokens.create, tokenArgs({}));
  const call: McpCall = {
    course: {
      kind: "tjejtraning",
      prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
      sessions: [{ endTime: "19:00", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
      spotsPerSession: null,
      startDate: "2030-09-04",
      status: "draft",
      summary: { en: "Pads.", sv: "Mittsar." },
      title: { en: "Women's muay thai", sv: "Tjejträning" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 8,
    },
    tool: "create_course",
  };
  const answer = await t.mutation(api.mcp.callTool, { call, token: made.token });
  if (answer.status !== "done" || !answer.result.ok || !("course" in answer.result.value)) {
    throw new Error("expected a course");
  }
  await sofie.mutation(api.courses.remove, { id: answer.result.value.course.id });

  expect(await coAdmin.query(api.mcpTokens.recentCalls, {})).toEqual([]);
  expect(await sofie.query(api.mcpTokens.recentCalls, {})).toEqual([
    {
      at: expect.any(Number),
      courseCount: 1,
      courses: [{ id: answer.result.value.course.id, title: null }],
      id: expect.any(String),
      outcome: "ok",
      problems: [],
      token: { name: "Claude på min dator", prefix: made.prefix },
      tool: "create_course",
    },
  ]);
});
