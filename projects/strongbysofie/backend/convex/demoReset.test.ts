import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { DEMO_BOOKINGS, DEMO_COURSES } from "../src/demoData";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { api, components, internal } from "./_generated/api";
import { createAuth } from "./auth";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { addSigningKey, modules, registerComponents, signedInUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

test("a reset empties courses, bookings, receipts and seller, so the seeds fill them again", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const [before] = await t.run(async (ctx) => await ctx.db.query("bookings").take(1));
  const historyOf = async (subject: string) =>
    await t.query(components.stateMachines.lib.list, {
      machine: "booking",
      paginationOpts: { cursor: null, numItems: 10 },
      subject,
    });
  expect((await historyOf(before?._id ?? "")).page.length).toBeGreaterThan(0);

  await t.mutation(internal.demoReset.resetDemoData, {});

  // The machines' history goes with the rows.
  expect((await historyOf(before?._id ?? "")).page).toEqual([]);
  expect(await t.query(api.courses.listPublic, {})).toEqual([]);
  for (const table of ["bookings", "receiptCounters", "settings"] as const) {
    expect(await t.run(async (ctx) => await ctx.db.query(table).collect())).toEqual([]);
  }
  expect(await t.mutation(internal.seed.seedPlaceholderCourses, {})).toStrictEqual({
    inserted: DEMO_COURSES.length,
  });
  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toStrictEqual({
    bookings: DEMO_BOOKINGS.length,
    seller: true,
  });
});

test("a reset keeps accounts: the demo admin still signs in and is still an admin", async () => {
  const t = setup();
  await addSigningKey(t);
  await t.mutation(internal.seed.seedDemoAdmin, {});

  await t.mutation(internal.demoReset.resetDemoData, {});

  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
    });
  });
  const admin = t.withIdentity({ subject: signedIn.user.id });
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});

test("a reset keeps people's API keys and empties the API calls, which name deleted courses", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const made = await admin.mutation(api.mcpTokens.create, { lifetimeDays: 90, name: "Claude" });
  await t.mutation(api.mcp.callTool, {
    call: { tool: "list_courses", when: "all" },
    token: made.token,
  });

  await t.mutation(internal.demoReset.resetDemoData, {});

  expect(await t.run(async (ctx) => await ctx.db.query("mcpAuditLog").collect())).toEqual([]);
  expect(await t.mutation(api.mcp.authenticate, { token: made.token })).toEqual({ status: "ok" });
});

test("a reset refuses on production and deletes nothing", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  vi.stubEnv("VERCEL_ENV", "production");
  await using _restore = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  await expect(t.mutation(internal.demoReset.resetDemoData, {})).rejects.toThrow(/production/);

  const kept = await t.run(async (ctx) => await ctx.db.query("courses").collect());
  expect(kept).toHaveLength(DEMO_COURSES.length);
});
