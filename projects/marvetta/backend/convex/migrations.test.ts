import { expect, test } from "vitest";
import { internal } from "./_generated/api";
import { deploymentReport } from "./migrations";
import { setupBackend } from "./test.setup";

test("with no migration pending, a deploy's run finishes at once", async () => {
  const t = setupBackend();
  await t.mutation(internal.migrations.runAll, {});
  expect(await t.query(internal.migrations.deploymentStatus, {})).toStrictEqual({
    failed: [],
    isDone: true,
  });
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
