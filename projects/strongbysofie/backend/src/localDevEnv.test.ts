import { expect, test } from "vitest";
import { convexEnvSchema } from "./env";
import { LOCAL_DEV_CONVEX_ENV, localConvexEnvUpdates, staleLocalEnvNames } from "./localDevEnv";

test("the local values satisfy the Convex env schema", () => {
  expect(convexEnvSchema.safeParse(LOCAL_DEV_CONVEX_ENV).success).toBe(true);
});

test("replaces missing and invalid values, keeps valid ones", () => {
  expect(localConvexEnvUpdates({})).toEqual({ ...LOCAL_DEV_CONVEX_ENV });
  expect(
    localConvexEnvUpdates({ ...LOCAL_DEV_CONVEX_ENV, EMAIL_FROM: "nope", SITE_URL: "nope" }),
  ).toEqual({
    EMAIL_FROM: LOCAL_DEV_CONVEX_ENV.EMAIL_FROM,
    SITE_URL: LOCAL_DEV_CONVEX_ENV.SITE_URL,
  });
  expect(localConvexEnvUpdates({ ...LOCAL_DEV_CONVEX_ENV })).toEqual({});
});

test("only the old placeholder Resend key is stale, never a key set by hand", () => {
  expect(staleLocalEnvNames({ ...LOCAL_DEV_CONVEX_ENV, RESEND_API_KEY: "placeholder" })).toEqual([
    "RESEND_API_KEY",
  ]);
  expect(staleLocalEnvNames({ ...LOCAL_DEV_CONVEX_ENV, RESEND_API_KEY: "re_real" })).toEqual([]);
  expect(staleLocalEnvNames({ ...LOCAL_DEV_CONVEX_ENV })).toEqual([]);
});
