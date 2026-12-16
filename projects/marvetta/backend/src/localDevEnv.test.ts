import { expect, test } from "vitest";
import { convexEnvSchema } from "./env";
import { LOCAL_DEV_CONVEX_ENV, localConvexEnvUpdates } from "./localDevEnv";

test("the local placeholders satisfy the Convex env schema", () => {
  expect(convexEnvSchema.safeParse(LOCAL_DEV_CONVEX_ENV).success).toBe(true);
});

test("replaces missing and invalid values, keeps valid ones", () => {
  expect(localConvexEnvUpdates({})).toEqual({ ...LOCAL_DEV_CONVEX_ENV });
  expect(
    localConvexEnvUpdates({ ...LOCAL_DEV_CONVEX_ENV, COACH_INVITE_CODE: "  ", SITE_URL: "nope" }),
  ).toEqual({
    COACH_INVITE_CODE: LOCAL_DEV_CONVEX_ENV.COACH_INVITE_CODE,
    SITE_URL: LOCAL_DEV_CONVEX_ENV.SITE_URL,
  });
  expect(localConvexEnvUpdates({ ...LOCAL_DEV_CONVEX_ENV })).toEqual({});
});
