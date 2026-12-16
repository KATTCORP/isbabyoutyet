import { expect, test } from "vitest";
import { internal } from "./_generated/api";
import { deploymentReport } from "./migrations";
import { currentTheme } from "../src/studioOptions";
import { coachWithStudio, frozenClock, setupBackend } from "./test.setup";

test("foldStudioIsShowcase folds the retired flag into isDemo and drops the key", async () => {
  using _clock = frozenClock("2026-12-15T09:00:00.000Z");
  const t = setupBackend();
  const showcase = await coachWithStudio(t, { name: "Seeded showcase", subject: "coach-1" });
  const real = await coachWithStudio(t, { name: "Real studio", subject: "coach-2" });
  const untouched = await coachWithStudio(t, { name: "Never had it", subject: "coach-3" });
  await t.run(async (ctx) => {
    await ctx.db.patch("studios", showcase.studioId, { isShowcase: true });
    await ctx.db.patch("studios", real.studioId, { isShowcase: false });
  });

  await t.mutation(internal.migrations.runAll, {});
  await t.finishAllScheduledFunctions(() => {});
  // Idempotent: a second run over clean rows changes nothing.
  await t.mutation(internal.migrations.run, { fn: "migrations:foldStudioIsShowcase", reset: true });
  await t.finishAllScheduledFunctions(() => {});

  const studios = await t.run(async (ctx) => await ctx.db.query("studios").collect());
  const byId = new Map(studios.map((studio) => [studio._id, studio]));
  expect(byId.get(showcase.studioId)?.isDemo).toBe(true);
  expect(byId.get(real.studioId)?.isDemo).toBe(false);
  expect(byId.get(untouched.studioId)?.isDemo).toBe(false);
  expect(studios.every((studio) => !("isShowcase" in studio))).toBe(true);
  expect(await t.query(internal.migrations.deploymentStatus, {})).toStrictEqual({
    failed: [],
    isDone: true,
  });
});

test("renameLegacyStudioThemes moves rows from before the bold themes onto their replacements", async () => {
  using _clock = frozenClock("2026-12-15T09:00:00.000Z");
  const t = setupBackend();
  const nordic = await coachWithStudio(t, { name: "Nordic", subject: "coach-1" });
  const bold = await coachWithStudio(t, { name: "Bold", subject: "coach-2" });
  const current = await coachWithStudio(t, { name: "Current", subject: "coach-3" });
  await t.run(async (ctx) => {
    await ctx.db.patch("studios", nordic.studioId, { theme: "nordic" });
    await ctx.db.patch("studios", bold.studioId, { theme: "bold" });
    await ctx.db.patch("studios", current.studioId, { theme: "riso" });
  });

  await t.mutation(internal.migrations.runAll, {});
  await t.finishAllScheduledFunctions(() => {});
  await t.mutation(internal.migrations.run, {
    fn: "migrations:renameLegacyStudioThemes",
    reset: true,
  });
  await t.finishAllScheduledFunctions(() => {});

  const studios = await t.run(async (ctx) => await ctx.db.query("studios").collect());
  const themes = new Map(studios.map((studio) => [studio._id, studio.theme]));
  expect(themes.get(nordic.studioId)).toBe("botanical");
  expect(themes.get(bold.studioId)).toBe("fightnight");
  expect(themes.get(current.studioId)).toBe("riso");
  expect(await t.query(internal.migrations.deploymentStatus, {})).toStrictEqual({
    failed: [],
    isDone: true,
  });
});

test("a studio's public page shows a legacy theme as the one that replaced it", () => {
  expect(currentTheme("soft")).toBe("sunrise");
  expect(currentTheme("midnight")).toBe("stage");
  expect(currentTheme("pool")).toBe("pool");
});

test("the deploy report names failed migrations and waits for every one", () => {
  expect(
    deploymentReport({
      expected: 2,
      statuses: [
        { error: "boom", isDone: false, name: "migrations:a" },
        { isDone: true, name: "migrations:b" },
      ],
    }),
  ).toStrictEqual({ failed: ["migrations:a: boom"], isDone: false });
  expect(
    deploymentReport({ expected: 2, statuses: [{ isDone: true, name: "migrations:b" }] }),
  ).toStrictEqual({ failed: [], isDone: false });
});
