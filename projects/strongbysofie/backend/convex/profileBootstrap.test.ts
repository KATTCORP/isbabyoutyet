import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { createAuth } from "./auth";
import { localeFromAcceptLanguage } from "./profileBootstrap";
import { TEST_PASSWORD, modules, registerComponents, signUpTestUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

async function deleteProfile(t: ReturnType<typeof setup>, userId: string) {
  await t.run(async (ctx) => {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) {
      throw new Error("expected sign-up profile");
    }
    await ctx.db.delete(profile._id);
  });
}

async function signIn(t: ReturnType<typeof setup>, opts: { email: string; headers: HeadersInit }) {
  await t.run(async (ctx) => {
    await createAuth(ctx).api.signInEmail({
      body: { email: opts.email, password: TEST_PASSWORD },
      headers: opts.headers,
    });
  });
}

test("localeFromAcceptLanguage picks the first tag, falling back to Swedish", () => {
  expect(localeFromAcceptLanguage("sv-SE,en;q=0.9")).toBe("sv");
  expect(localeFromAcceptLanguage("en-US,sv;q=0.9")).toBe("en");
  expect(localeFromAcceptLanguage("en_GB")).toBe("en");
  expect(localeFromAcceptLanguage("fr-FR,en;q=0.9")).toBe("sv");
  expect(localeFromAcceptLanguage(null)).toBe("sv");
});

test("sign-up creates a profile from Accept-Language and the time zone hint", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "locale@example.com",
    headers: { "accept-language": "sv-SE,en;q=0.9", "x-time-zone": "Asia/Tokyo" },
    name: "Locale User",
  });

  expect(
    await t.withIdentity({ subject: signedUp.user.id }).query(api.profile.get, {}),
  ).toMatchObject({ locale: "sv", timeZone: "Asia/Tokyo" });
});

test("an unknown time zone hint falls back to Stockholm", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "tz@example.com",
    headers: { "accept-language": "en-GB", "x-time-zone": "Not/A_Zone" },
    name: "Zone User",
  });

  expect(
    await t.withIdentity({ subject: signedUp.user.id }).query(api.profile.get, {}),
  ).toMatchObject({ locale: "en", timeZone: "Europe/Stockholm" });
});

test("sign-in recreates a missing profile", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "legacy@example.com",
    headers: null,
    name: "Legacy",
  });
  await deleteProfile(t, signedUp.user.id);

  await signIn(t, {
    email: "legacy@example.com",
    headers: { "accept-language": "sv", "x-time-zone": "America/New_York" },
  });

  expect(
    await t.withIdentity({ subject: signedUp.user.id }).query(api.profile.get, {}),
  ).toMatchObject({ locale: "sv", timeZone: "America/New_York" });
});

test("sign-in does not replace saved preferences", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "saved@example.com",
    headers: { "accept-language": "sv-SE", "x-time-zone": "Asia/Tokyo" },
    name: "Saved",
  });

  await signIn(t, {
    email: "saved@example.com",
    headers: { "accept-language": "en-GB", "x-time-zone": "America/New_York" },
  });

  expect(
    await t.withIdentity({ subject: signedUp.user.id }).query(api.profile.get, {}),
  ).toMatchObject({ locale: "sv", timeZone: "Asia/Tokyo" });
});
