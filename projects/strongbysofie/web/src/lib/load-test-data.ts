/**
 * Fetches the test data the "🧪 Fyll i testdata" buttons fill in
 * (`test-data.ts`), when one is pressed. The buttons only render where
 * `hasDemoLogin` is on, so a production page never asks for that file.
 */
export function loadTestData() {
  return import("@/lib/test-data");
}
