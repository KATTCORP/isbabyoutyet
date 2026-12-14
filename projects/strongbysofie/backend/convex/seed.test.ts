import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { api, internal } from "./_generated/api";
import { createAuth } from "./auth";
import schema from "./schema";
import { modules, registerComponents, signUpTestUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

async function signInDemoAdmin(t: ReturnType<typeof setup>) {
  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
    });
  });
  return t.withIdentity({ subject: signedIn.user.id });
}

test("seedDemoAdmin creates an admin who signs in with the demo password", async () => {
  const t = setup();

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toStrictEqual({
    created: true,
    email: DEMO_ADMIN.email,
  });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("seedDemoAdmin run again keeps the same account and its admin flag", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const first = await signInDemoAdmin(t);

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toStrictEqual({
    created: false,
    email: DEMO_ADMIN.email,
  });

  const again = await signInDemoAdmin(t);
  expect(await again.query(api.profile.get, {})).toStrictEqual(
    await first.query(api.profile.get, {}),
  );
  expect(await again.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});

test("seedDemoAdmin makes an existing account with the demo email an admin again", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: DEMO_ADMIN.email,
    headers: null,
    name: DEMO_ADMIN.name,
  });
  const account = t.withIdentity({ subject: signedUp.user.id });
  expect(await account.query(api.profile.get, {})).toMatchObject({ isAdmin: false });

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toMatchObject({ created: false });

  expect(await account.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});
