/**
 * Data migrations (`@convex-dev/migrations`), as in Is Baby Out Yet?.
 * `configure:vercel` calls {@link runAll} after every deploy and waits for
 * {@link deploymentStatus}; register each walker in both lists. See the
 * `convex-schema-migration` skill for the deploy order.
 */
import { Migrations } from "@convex-dev/migrations";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { components, internal } from "./_generated/api";
import type { DataModel, Doc } from "./_generated/dataModel";
import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";

export const migrations = new Migrations<DataModel>(components.migrations);

/** Runs one migration from the CLI: `npx convex run migrations:run '{"fn": "…"}'`. */
export const run = migrations.runner();

/**
 * Folds the retired `studios.isShowcase` into `isDemo`: a showcase studio
 * (seeded by us) is a demo studio, and the key goes. Idempotent: a row
 * without the key is left alone.
 */
export async function foldStudioIsShowcaseDoc(ctx: MutationCtx, studio: Doc<"studios">) {
  if (studio.isShowcase === undefined) {
    return;
  }
  await ctx.db.patch("studios", studio._id, {
    isDemo: studio.isDemo || studio.isShowcase,
    isShowcase: undefined,
  });
}

export const foldStudioIsShowcase = migrations.define({
  migrateOne: foldStudioIsShowcaseDoc,
  table: "studios",
});

export const runTableMigrations = migrations.runner([internal.migrations.foldStudioIsShowcase]);

const TABLE_MIGRATION_NAMES = ["migrations:foldStudioIsShowcase"] as const;

const deploymentStatusValidator = v.object({ failed: v.array(v.string()), isDone: v.boolean() });

/** The part of `migrations.getStatus` the deploy reads. */
type MigrationStatus = { error?: string; isDone: boolean; name: string };

/** The migrations that failed, and whether every one of `expected` has finished. */
export function deploymentReport(opts: {
  expected: number;
  statuses: ReadonlyArray<MigrationStatus>;
}): Infer<typeof deploymentStatusValidator> {
  return {
    failed: opts.statuses.flatMap((status) =>
      status.error === undefined ? [] : [`${status.name}: ${status.error}`],
    ),
    isDone:
      opts.statuses.length === opts.expected && opts.statuses.every((status) => status.isDone),
  };
}

/** What `configure:vercel` polls: the migrations that failed, and whether all have finished. */
export const deploymentStatus = internalQuery({
  args: {},
  handler: async (ctx) =>
    deploymentReport({
      expected: TABLE_MIGRATION_NAMES.length,
      statuses: await migrations.getStatus(ctx, { migrations: [...TABLE_MIGRATION_NAMES] }),
    }),
  returns: deploymentStatusValidator,
});

/** Starts every pending migration; called by `configure:vercel` on each deploy. */
export const runAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    await ctx.runMutation(internal.migrations.runTableMigrations, {});
    return null;
  },
  returns: v.null(),
});
