import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { modules, registerComponents, signUpTestUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

test("anonymous callers have no profile", async () => {
  const t = setup();

  expect(await t.query(api.profile.get, {})).toBeNull();
});

test("a signed-in user reads their account and preferences", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "sofie@example.com",
    headers: { "accept-language": "sv-SE,sv;q=0.9", "x-time-zone": "Europe/Stockholm" },
    name: "Sofie",
  });

  expect(await t.withIdentity({ subject: signedUp.user.id }).query(api.profile.get, {})).toEqual({
    email: "sofie@example.com",
    emailVerified: false,
    isAdmin: false,
    locale: "sv",
    name: "Sofie",
    timeZone: "Europe/Stockholm",
  });
});

test("an identity without a profile row or account reads the defaults", async () => {
  const t = setup();

  expect(await t.withIdentity({ subject: "ghost" }).query(api.profile.get, {})).toEqual({
    email: "",
    emailVerified: false,
    isAdmin: false,
    locale: "sv",
    name: "",
    timeZone: "Europe/Stockholm",
  });
});
