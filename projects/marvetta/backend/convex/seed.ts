import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { MutationCtx } from "./_generated/server";
import { env, internalAction, internalMutation } from "./_generated/server";
import { SHOWCASE_STUDIOS, SHOWCASE_STUDIO_KEYS } from "../src/seedStudios";
import { DEMO_COACHES } from "../src/seedCredentials";
import { INVITE_CODE_FIELD } from "../src/coachInvite";
import { createAuth } from "./auth";
import { tokenIdentifierForAuthUserId } from "./authIdentity";
import { getProfileByTokenIdentifier } from "./profile";
import { ensureDemoStudio } from "./demoStudio";
import { createSeedStudio, seedOfferingBookings, seedScenarios } from "./seedStudio";

type DemoCoach = (typeof DEMO_COACHES)[number];

type CoachUser = { created: boolean; emailVerified: boolean; userId: string };

type SignUpBodyWithInvite = Record<typeof INVITE_CODE_FIELD, string> & {
  email: string;
  name: string;
  password: string;
};

/**
 * The coach's Better Auth user id, signing them up when they don't exist yet.
 * Sign-up goes through the same invite check as the web form, with the
 * deployment's own `COACH_INVITE_CODE`, so a backend without one fails here.
 */
async function ensureCoachUser(ctx: MutationCtx, coach: DemoCoach): Promise<CoachUser> {
  const existing = await ctx.runQuery(components.betterAuth.adapter.findOne, {
    model: "user",
    where: [{ field: "email", value: coach.email }],
  });
  if (existing) {
    return {
      created: false,
      emailVerified: existing.emailVerified,
      userId: String(existing._id),
    };
  }
  // Better Auth types the body without extra keys, but its schema accepts
  // them, and the invite hook reads this one.
  const body: SignUpBodyWithInvite = {
    email: coach.email,
    [INVITE_CODE_FIELD]: env.COACH_INVITE_CODE ?? "",
    name: coach.name,
    password: coach.password,
  };
  const result = await createAuth(ctx).api.signUpEmail({ body });
  return { created: true, emailVerified: result.user.emailVerified, userId: result.user.id };
}

/** Sets the coach's `emailVerified` to the seeded value. */
async function ensureEmailVerified(ctx: MutationCtx, opts: { coach: DemoCoach; user: CoachUser }) {
  if (opts.user.emailVerified === opts.coach.emailVerified) {
    return;
  }
  await ctx.runMutation(components.betterAuth.adapter.updateOne, {
    input: {
      model: "user",
      update: { emailVerified: opts.coach.emailVerified, updatedAt: Date.now() },
      where: [{ field: "_id", value: opts.user.userId }],
    },
  });
}

/** Pins the seeded locale and time zone, whatever the sign-up hook guessed. */
async function ensureCoachProfile(ctx: MutationCtx, opts: { coach: DemoCoach; userId: string }) {
  const tokenIdentifier = tokenIdentifierForAuthUserId(opts.userId);
  const profile = await getProfileByTokenIdentifier(ctx, tokenIdentifier);
  if (!profile) {
    await ctx.db.insert("userProfiles", {
      locale: opts.coach.locale,
      timeZone: opts.coach.timeZone,
      tokenIdentifier,
      userId: opts.userId,
    });
    return;
  }
  if (profile.locale !== opts.coach.locale || profile.timeZone !== opts.coach.timeZone) {
    await ctx.db.patch(profile._id, {
      locale: opts.coach.locale,
      timeZone: opts.coach.timeZone,
    });
  }
}

/**
 * One test coach from `DEMO_COACHES`: signs them up if needed (password
 * `password`) and resets their locale, time zone and email verification.
 * One coach per transaction: each sign-up hashes a password, and three in
 * one mutation can pass Convex's one-second limit.
 */
export const seedDemoCoach = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const coach = DEMO_COACHES.find((candidate) => candidate.email === args.email);
    if (!coach) {
      throw new Error(`${args.email} isn't a test coach.`);
    }
    const user = await ensureCoachUser(ctx, coach);
    await ensureEmailVerified(ctx, { coach, user });
    await ensureCoachProfile(ctx, { coach, userId: user.userId });
    return user.created;
  },
  returns: v.boolean(),
});

/**
 * Creates the test coaches in `DEMO_COACHES` and resets their locale, time
 * zone and email verification. Idempotent: an existing coach keeps their
 * account and password. Run by `pnpm setup-dev` / `pnpm seed` locally and by
 * `configureVercel.ts` on previews, never on production.
 */
export const seedDemoCoaches = internalAction({
  args: {},
  handler: async (ctx) => {
    let created = 0;
    for (const coach of DEMO_COACHES) {
      if (await ctx.runMutation(internal.seed.seedDemoCoach, { email: coach.email })) {
        created += 1;
      }
    }
    return { created, total: DEMO_COACHES.length };
  },
  returns: v.object({ created: v.number(), total: v.number() }),
});

/**
 * The marketing site's public demo studio (`src/seedStudios/demoStudio.ts`):
 * created once, its copy refreshed on every run. Unlike the test coaches it
 * runs in every environment, production included (`configureVercel.ts`).
 */
export const seedDemoStudio = internalMutation({
  args: {},
  handler: async (ctx) => await ensureDemoStudio(ctx.db, Date.now()),
  returns: v.object({ created: v.boolean(), handle: v.string() }),
});

const showcaseKeyValidator = v.union(
  v.literal(SHOWCASE_STUDIO_KEYS[0]),
  v.literal(SHOWCASE_STUDIO_KEYS[1]),
);

/**
 * Showcase step 1: the studio, owned by its test coach, unless the coach
 * already has it (looked up by owner and name); then only its theme and
 * accent are brought up to date.
 */
export const seedShowcaseStudio = internalMutation({
  args: { key: showcaseKeyValidator, now: v.number() },
  handler: async (ctx, args) => {
    const showcase = SHOWCASE_STUDIOS[args.key];
    const owner = await ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "user",
      where: [{ field: "email", value: showcase.ownerEmail }],
    });
    if (!owner) {
      throw new Error(`No ${showcase.ownerEmail}: run seed:seedDemoCoaches first.`);
    }
    const ownerUserId = String(owner._id);
    const memberships = await ctx.db
      .query("studioMembers")
      .withIndex("by_userId", (q) => q.eq("userId", ownerUserId))
      .take(20);
    for (const membership of memberships) {
      const studio = await ctx.db.get("studios", membership.studioId);
      if (studio?.name === showcase.content.name) {
        // The look is the seed's to keep: a re-seed brings a renamed or
        // restyled theme along, as the demo studio's refresh does.
        await ctx.db.patch("studios", studio._id, {
          accent: showcase.content.accent,
          isShowcase: true,
          theme: showcase.content.theme,
        });
        return { created: false, studioId: studio._id };
      }
    }
    const studio = await createSeedStudio(ctx.db, {
      content: showcase.content,
      isDemo: false,
      now: args.now,
      ownerUserId,
    });
    return { created: true, studioId: studio._id };
  },
  returns: v.object({ created: v.boolean(), studioId: v.id("studios") }),
});

/** Showcase step 2: one offering's bookings (skipped if it has some). */
export const seedShowcaseBookings = internalMutation({
  args: {
    key: showcaseKeyValidator,
    now: v.number(),
    offeringKey: v.string(),
    studioId: v.id("studios"),
  },
  handler: async (ctx, args) => {
    const studio = (await ctx.db.get("studios", args.studioId))!;
    return await seedOfferingBookings(ctx.db, {
      content: SHOWCASE_STUDIOS[args.key].content,
      now: args.now,
      offeringKey: args.offeringKey,
      studio,
    });
  },
  returns: v.boolean(),
});

/** Showcase step 3: sick day, refunds, queues, and every client's totals. */
export const seedShowcaseScenarios = internalMutation({
  args: { key: showcaseKeyValidator, now: v.number(), studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const studio = (await ctx.db.get("studios", args.studioId))!;
    return await seedScenarios(ctx.db, {
      content: SHOWCASE_STUDIOS[args.key].content,
      now: args.now,
      studio,
    });
  },
  returns: v.boolean(),
});

/**
 * The test coaches' studios (`src/seedStudios/`): Elin's busy Kraft Muay
 * Thai and Hannah's new London studio; Åsa has none. Run after
 * `seedDemoCoaches`, on local backends and previews only. Each step is its
 * own transaction and skips work already done, so re-running never
 * duplicates and finishes a seed that was interrupted.
 */
export const seedShowcase = internalAction({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let created = 0;
    for (const key of SHOWCASE_STUDIO_KEYS) {
      const step = await ctx.runMutation(internal.seed.seedShowcaseStudio, { key, now });
      if (step.created) {
        created += 1;
      }
      for (const offering of SHOWCASE_STUDIOS[key].content.offerings) {
        await ctx.runMutation(internal.seed.seedShowcaseBookings, {
          key,
          now,
          offeringKey: offering.key,
          studioId: step.studioId,
        });
      }
      await ctx.runMutation(internal.seed.seedShowcaseScenarios, {
        key,
        now,
        studioId: step.studioId,
      });
    }
    return { created, total: SHOWCASE_STUDIO_KEYS.length };
  },
  returns: v.object({ created: v.number(), total: v.number() }),
});
