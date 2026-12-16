/**
 * Data migrations (`@convex-dev/migrations`), as in Is Baby Out Yet?.
 * `configure:vercel` calls {@link runAll} after every deploy and waits for
 * {@link deploymentStatus}; register each walker in both lists. See the
 * `convex-schema-migration` skill for the deploy order.
 */
import { Migrations } from "@convex-dev/migrations";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { internalMutation, internalQuery } from "./_generated/server";

export const migrations = new Migrations<DataModel>(components.migrations);

/** Runs one migration from the CLI: `npx convex run migrations:run '{"fn": "…"}'`. */
export const run = migrations.runner();

/**
 * The table migrations `runAll` starts on each deploy, by name. None is
 * pending: the last two (folding `isShowcase` into `isDemo`, and moving
 * studios off the pre-#535 theme keys) finished on production and were
 * removed with the fields they cleaned up. To add one, define it with
 * `migrations.define`, start it from `runAll` (through a
 * `migrations.runner([...])`) and list its name here.
 */
const TABLE_MIGRATION_NAMES: ReadonlyArray<string> = [];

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

/**
 * Starts every pending migration; called by `configure:vercel` on each
 * deploy. None is pending (see {@link TABLE_MIGRATION_NAMES}).
 */
export const runAll = internalMutation({
  args: {},
  handler: async () => null,
  returns: v.null(),
});
