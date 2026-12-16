import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { components, internal } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents } from "./test.setup";
import { DEMO_COACHES } from "../src/seedCredentials";
import { tokenIdentifierForAuthUserId } from "./authIdentity";
import { createAuth } from "./auth";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

/** Unsets `COACH_INVITE_CODE` until disposed. */
function withoutInviteCode() {
  const previous = process.env.COACH_INVITE_CODE;
  delete process.env.COACH_INVITE_CODE;
  return makeResource({}, () => {
    process.env.COACH_INVITE_CODE = previous;
  });
}

async function userFor(t: ReturnType<typeof setup>, email: string) {
  return await t.query(components.betterAuth.adapter.findOne, {
    model: "user",
    where: [{ field: "email", value: email }],
  });
}

async function profileFor(t: ReturnType<typeof setup>, email: string) {
  return await t.run(async (ctx) => {
    const user = await ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "user",
      where: [{ field: "email", value: email }],
    });
    if (!user) {
      return null;
    }
    return await ctx.db
      .query("userProfiles")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", tokenIdentifierForAuthUserId(String(user._id))),
      )
      .unique();
  });
}

test("seeds every test coach with their locale and time zone, once", async () => {
  const t = setup();

  expect(await t.action(internal.seed.seedDemoCoaches, {})).toStrictEqual({
    created: DEMO_COACHES.length,
    total: DEMO_COACHES.length,
  });
  expect(await t.action(internal.seed.seedDemoCoaches, {})).toStrictEqual({
    created: 0,
    total: DEMO_COACHES.length,
  });

  for (const coach of DEMO_COACHES) {
    expect(await profileFor(t, coach.email)).toMatchObject({
      locale: coach.locale,
      timeZone: coach.timeZone,
    });
    expect((await userFor(t, coach.email))?.emailVerified).toBe(coach.emailVerified);
  }
});

test("the test coaches cover both languages and both email states", () => {
  expect(new Set(DEMO_COACHES.map((coach) => coach.locale))).toStrictEqual(
    new Set(["en-GB", "sv"]),
  );
  expect(new Set(DEMO_COACHES.map((coach) => coach.emailVerified))).toStrictEqual(
    new Set([true, false]),
  );
});

test("a seeded coach signs in with the listed password", async () => {
  const t = setup();
  await t.action(internal.seed.seedDemoCoaches, {});
  const coach = DEMO_COACHES[1];

  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: coach.email, password: coach.password },
    });
  });

  expect(signedIn.user.name).toBe(coach.name);
});

test("re-seeding restores a coach's locale, time zone and email verification", async () => {
  const t = setup();
  await t.action(internal.seed.seedDemoCoaches, {});
  const coach = DEMO_COACHES[0];
  const profile = await profileFor(t, coach.email);
  const user = await userFor(t, coach.email);
  await t.run(async (ctx) => {
    await ctx.db.patch(profile!._id, { locale: "en-GB", timeZone: "Asia/Tokyo" });
    await ctx.runMutation(components.betterAuth.adapter.updateOne, {
      input: {
        model: "user",
        update: { emailVerified: !coach.emailVerified },
        where: [{ field: "_id", value: String(user!._id) }],
      },
    });
  });

  await t.action(internal.seed.seedDemoCoaches, {});

  expect(await profileFor(t, coach.email)).toMatchObject({
    locale: coach.locale,
    timeZone: coach.timeZone,
  });
  expect((await userFor(t, coach.email))?.emailVerified).toBe(coach.emailVerified);
});

test("a backend without an invite code refuses to seed", async () => {
  using _env = withoutInviteCode();
  const t = setup();

  await expect(t.action(internal.seed.seedDemoCoaches, {})).rejects.toThrow(
    "Sign-up needs a valid invite code.",
  );
});

test("only test coaches can be seeded one by one", async () => {
  const t = setup();

  await expect(
    t.mutation(internal.seed.seedDemoCoach, { email: "someone@example.com" }),
  ).rejects.toThrow("isn't a test coach");
});

test("re-seeding gives a coach whose profile went missing a new one", async () => {
  const t = setup();
  await t.action(internal.seed.seedDemoCoaches, {});
  const coach = DEMO_COACHES[1];
  const profile = await profileFor(t, coach.email);
  await t.run(async (ctx) => {
    await ctx.db.delete(profile!._id);
  });
  expect(await profileFor(t, coach.email)).toBeNull();

  await t.action(internal.seed.seedDemoCoaches, {});

  expect(await profileFor(t, coach.email)).toMatchObject({
    locale: coach.locale,
    timeZone: coach.timeZone,
  });
});
