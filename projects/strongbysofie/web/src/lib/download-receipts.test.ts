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
const MANY: ReceiptsRequest = { bookingIds: [BEA], courseSlug: null, kind: "zip" };

type Load = Parameters<typeof downloadReceipts>[1];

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

test("one receipt is saved as a PDF, many as a zip named after the course", async () => {
  using watched = watchDownloads();
  const load = vi.fn<Load>().mockResolvedValue([
    {
      heading: "Kvitto",
      locale: "sv",
      number: "2027-001",
      paidOn: "2027-01-12",
      rows: [{ label: "Köpare", value: "Bea Berg" }],
    },
  ]);

  await downloadReceipts(ONE, load);
  await downloadReceipts(MANY, load);
  await downloadReceipts({ ...MANY, courseSlug: "mammatraning-var-2027" }, load);

  expect(load.mock.calls).toEqual(Array.from({ length: 3 }, () => [{ bookingIds: [BEA] }]));
  expect(watched.names).toEqual([
    "2027-01-12-kvitto-2027-001.pdf",
    "kvitton.zip",
    "kvitton-mammatraning-var-2027.zip",
  ]);
  expect(watched.blobs.map((blob) => blob.type)).toEqual([
    "application/pdf",
    "application/zip",
    "application/zip",
  ]);
  expect(watched.failed).not.toHaveBeenCalled();
});

test("when the receipts can't be had, nothing is saved and it says so", async () => {
  using watched = watchDownloads();

  await downloadReceipts(MANY, async () => {
    throw new Error("Receipt 2027-001 can't be printed: its seller is unreadable");
  });

  expect(watched.names).toEqual([]);
  expect(watched.failed).toHaveBeenCalledWith(m.admin_receipts_failed());
});
