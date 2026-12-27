import { expect, test } from "vitest";

import { exportFilename } from "@/lib/export-filename";
import type { ExportScope } from "@/lib/export-filename";

const ALL: ExportScope = { course: null, status: null };
const COURSE = "mammatraning-var-2027";
/** Its SHA-256 starts with ba7816. */
const CONTENT = "abc";

test("without a filter, a file is named after what it holds and its checksum", async () => {
  expect(await exportFilename("bokningar", { content: CONTENT, scope: ALL })).toBe(
    "bokningar-ba7816.csv",
  );
  expect(await exportFilename("kvitton", { content: CONTENT, scope: ALL })).toBe(
    "kvitton-ba7816.zip",
  );
});

test("a chosen course is in the name, a deleted one by its title", async () => {
  const named = async (course: string) =>
    await exportFilename("kvitton", { content: CONTENT, scope: { course, status: null } });

  expect(await named(COURSE)).toBe("kvitton-mammatraning-var-2027-ba7816.zip");
  expect(await named("Tjejpasset höst (kväll)")).toBe("kvitton-tjejpasset-host-kvall-ba7816.zip");
});

test.each([
  ["booked", "obetalda"],
  ["paid", "betalda"],
  ["cancelled", "avbokade"],
] as const)("the status %s is in the name as %s, after the course", async (status, word) => {
  const named = async (course: string | null) =>
    await exportFilename("bokningar", { content: CONTENT, scope: { course, status } });

  expect(await named(null)).toBe(`bokningar-${word}-ba7816.csv`);
  expect(await named(COURSE)).toBe(`bokningar-mammatraning-var-2027-${word}-ba7816.csv`);
});
