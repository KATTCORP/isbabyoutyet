import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { PLACEHOLDER_COURSES } from "../src/courses";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { api, internal } from "./_generated/api";
import { createAuth } from "./auth";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

test("a reset empties the courses, so the seed that follows fills them again", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});

  expect(await t.mutation(internal.demoReset.resetDemoData, {})).toStrictEqual({
    deleted: PLACEHOLDER_COURSES.length,
  });
  expect(await t.query(api.courses.listPublic, {})).toEqual([]);

  expect(await t.mutation(internal.seed.seedPlaceholderCourses, {})).toStrictEqual({
    inserted: PLACEHOLDER_COURSES.length,
  });
});

test("a reset keeps accounts: the demo admin still signs in and is still an admin", async () => {
  const t = setup();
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

test("a reset refuses on production and deletes nothing", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  vi.stubEnv("VERCEL_ENV", "production");
  await using _restore = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  await expect(t.mutation(internal.demoReset.resetDemoData, {})).rejects.toThrow(/production/);

  expect(await t.query(api.courses.listPublic, {})).toHaveLength(PLACEHOLDER_COURSES.length);
});
