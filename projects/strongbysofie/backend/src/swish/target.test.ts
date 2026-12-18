import { expect, test } from "vitest";
import { SWISH_PRODUCTION_API_URL, swishTargetProblem } from "./target";

const MSS = "https://mss.cpc.getswish.net/swish-cpcapi";

test("production takes real payments only", () => {
  expect(swishTargetProblem({ isProduction: true, swishApiUrl: SWISH_PRODUCTION_API_URL })).toBe(
    null,
  );
  expect(
    swishTargetProblem({ isProduction: true, swishApiUrl: `${SWISH_PRODUCTION_API_URL}/` }),
  ).toBe(null);
  expect(swishTargetProblem({ isProduction: true, swishApiUrl: MSS })).toMatch(/real Swish API/);
  expect(swishTargetProblem({ isProduction: true, swishApiUrl: "fake" })).toMatch(/real Swish API/);
});

test("previews never take real payments", () => {
  expect(swishTargetProblem({ isProduction: false, swishApiUrl: MSS })).toBe(null);
  expect(
    swishTargetProblem({ isProduction: false, swishApiUrl: SWISH_PRODUCTION_API_URL }),
  ).toMatch(/simulator/);
});
