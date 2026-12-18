import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { modules, registerComponents, sessionIdentity, signUpTestUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

test("setAdmin flips isAdmin on the account with that email", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "sofie@example.com",
    headers: null,
    name: "Sofie",
  });
  const sofie = t.withIdentity(await sessionIdentity(t, signedUp));
  expect(await sofie.query(api.profile.get, {})).toMatchObject({ isAdmin: false });

  await t.mutation(internal.admins.setAdmin, { email: " Sofie@Example.com ", isAdmin: true });
  expect(await sofie.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  expect(await sofie.query(api.courses.listAll, {})).toEqual([]);

  await t.mutation(internal.admins.setAdmin, { email: "sofie@example.com", isAdmin: false });
  expect(await sofie.query(api.courses.listAll, {})).toBeNull();
});

test("setAdmin fails for an unknown email", async () => {
  const t = setup();

  await expect(
    t.mutation(internal.admins.setAdmin, { email: "nobody@example.com", isAdmin: true }),
  ).rejects.toThrow("No account with the email nobody@example.com");
});
