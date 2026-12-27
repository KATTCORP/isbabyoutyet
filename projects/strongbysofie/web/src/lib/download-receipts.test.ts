// @vitest-environment jsdom
import { toast } from "sonner";
import { expect, test, vi } from "vitest";
import type { MockInstance } from "vitest";

import { downloadReceipts } from "@/lib/download-receipts";
import type { ReceiptsRequest } from "@/lib/download-receipts";
import { m } from "@/paraglide/messages";
import { bookingId } from "@/test/adminFixtures";

const BEA = bookingId("booking-bea");
const ONE: ReceiptsRequest = { bookingId: BEA, kind: "pdf" };
const MANY: ReceiptsRequest = {
  bookingIds: [BEA],
  kind: "zip",
  scope: { course: "mammatraning-var-2027", status: "paid" },
};

type Load = Parameters<typeof downloadReceipts>[1];
type Receipts = Awaited<ReturnType<Load>>;

type WatchedDownloads = Disposable & {
  /** The files handed to the browser. */
  readonly blobs: Array<Blob>;
  readonly failed: MockInstance<typeof toast.error>;
  readonly names: Array<string>;
};

/** The browser's own download, watched: jsdom has no blob URLs. */
function watchDownloads(): WatchedDownloads {
  vi.useFakeTimers();
  const blobs: Array<Blob> = [];
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override readonly createObjectURL = (blob: Blob) => {
        blobs.push(blob);
        return "blob:made-here";
      };
      static override readonly revokeObjectURL = () => {};
    },
  );
  const names: Array<string> = [];
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
    names.push(...Array.from(document.querySelectorAll("a"), (link) => link.download));
  });
  const failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  return {
    blobs,
    failed,
    names,
    [Symbol.dispose]: () => {
      failed.mockRestore();
      click.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    },
  };
}

const BEAS: Receipts[number] = {
  heading: "Kvitto",
  locale: "sv",
  number: "2027-001",
  paidOn: "2027-01-12",
  rows: [{ label: "Köpare", value: "Bea Berg" }],
};
const ANNAS: Receipts[number] = { ...BEAS, number: "2027-002" };

test("one receipt is saved as a PDF, many as a zip named after the filters", async () => {
  using watched = watchDownloads();
  const load = vi.fn<Load>().mockResolvedValue([BEAS]);

  await downloadReceipts(ONE, load);
  await downloadReceipts(MANY, load);

  expect(load.mock.calls).toEqual(Array.from({ length: 2 }, () => [{ bookingIds: [BEA] }]));
  expect(watched.names).toEqual([
    "2027-01-12-kvitto-2027-001.pdf",
    expect.stringMatching(/^kvitton-mammatraning-var-2027-betalda-[0-9a-f]{6}\.zip$/),
  ]);
  expect(watched.blobs.map((blob) => blob.type)).toEqual(["application/pdf", "application/zip"]);
  expect(watched.failed).not.toHaveBeenCalled();
});

test("the same receipts get the same zip name, later and in any order; a changed one another", async () => {
  using watched = watchDownloads();

  vi.setSystemTime("2027-02-01T12:00:00.000Z");
  await downloadReceipts(MANY, async () => [BEAS, ANNAS]);
  vi.setSystemTime("2027-02-02T12:00:00.000Z");
  await downloadReceipts(MANY, async () => [ANNAS, BEAS]);
  await downloadReceipts(MANY, async () => [
    BEAS,
    { ...ANNAS, rows: [{ label: "Köpare", value: "Anna Berg" }] },
  ]);

  const [first, again, changed] = watched.names;
  expect(watched.names).toHaveLength(3);
  expect(again).toBe(first);
  expect(changed).not.toBe(first);
});

test("when the receipts can't be had, nothing is saved and it says so", async () => {
  using watched = watchDownloads();

  await downloadReceipts(MANY, async () => {
    throw new Error("Receipt 2027-001 can't be printed: its seller is unreadable");
  });

  expect(watched.names).toEqual([]);
  expect(watched.failed).toHaveBeenCalledWith(m.admin_receipts_failed());
});
