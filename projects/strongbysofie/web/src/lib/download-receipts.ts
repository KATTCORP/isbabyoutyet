import type { api } from "@strongbysofie/backend/convex/_generated/api";
import { createClientOnlyFn } from "@tanstack/react-start";
import { captureError } from "@workspace/sentry/browser";
import type { FunctionArgs } from "convex/server";
import { toast } from "sonner";

import { downloadBlob } from "@/lib/download-file";
import { exportFilename } from "@/lib/export-filename";
import type { ExportScope } from "@/lib/export-filename";
import type { PrintableReceipt } from "@/lib/receipt-pdf";
import { m } from "@/paraglide/messages";

type BookingIds = FunctionArgs<typeof api.receipts.printable>["bookingIds"];

/** One booking's receipt as a PDF, or many as a zip with a PDF each. */
export type ReceiptsRequest =
  | { readonly bookingId: BookingIds[number]; readonly kind: "pdf" }
  | {
      readonly bookingIds: BookingIds;
      readonly kind: "zip";
      /** For the zip's name. */
      readonly scope: ExportScope;
    };

/** The PDF and zip maker: the pages with a receipt to download fetch it when idle (`useIdlePreload`), a click if they haven't. Left out of the server's build. */
export const loadReceiptPdf = createClientOnlyFn(async () => await import("@/lib/receipt-pdf"));

/**
 * Fetches the receipts (`load`: `receipts.printable`), makes the file here
 * in the browser and saves it. All or nothing: whatever goes wrong saves no file
 * and says so in a toast. Never rejects.
 */
export async function downloadReceipts(
  request: ReceiptsRequest,
  load: (args: { bookingIds: BookingIds }) => Promise<ReadonlyArray<PrintableReceipt>>,
) {
  try {
    const [receipts, { receiptFile, receiptsZip }] = await Promise.all([
      load({ bookingIds: request.kind === "pdf" ? [request.bookingId] : request.bookingIds }),
      loadReceiptPdf(),
    ]);
    if (request.kind === "zip") {
      // What the receipts say, in the order of their numbers. Not the zip's own
      // bytes: it and its PDFs hold the time they were made.
      const content = JSON.stringify(
        receipts.toSorted((a, b) => (a.number < b.number ? -1 : a.number > b.number ? 1 : 0)),
      );
      downloadBlob({
        blob: await receiptsZip(receipts),
        filename: await exportFilename("kvitton", { content, scope: request.scope }),
      });
      return;
    }
    const [receipt] = receipts;
    if (!receipt) {
      throw new Error("The backend answered no receipt");
    }
    downloadBlob(await receiptFile(receipt));
  } catch (error) {
    captureError(error);
    toast.error(m.admin_receipts_failed());
  }
}
