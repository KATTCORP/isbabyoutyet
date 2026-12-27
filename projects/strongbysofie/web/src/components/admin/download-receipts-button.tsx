import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { useTransition } from "react";

import type { AdminBooking } from "@/lib/admin-bookings";
import type { ReceiptsRequest } from "@/lib/download-receipts";
import { m } from "@/paraglide/messages";

/** Saves the receipts asked for. Settles when they are saved, or it has said why not; never rejects. */
export type OnDownloadReceipts = (request: ReceiptsRequest) => Promise<void>;

/** Busy until the file is there; disabled when there is nothing to save (`null`). */
function DownloadButton(props: {
  label: string;
  onDownload: OnDownloadReceipts;
  request: ReceiptsRequest | null;
}) {
  const [downloading, startDownload] = useTransition();
  const request = props.request;
  return (
    <Button
      aria-busy={downloading}
      className="h-11"
      disabled={downloading || request === null}
      onClick={() => {
        if (request === null) {
          return;
        }
        startDownload(async () => {
          await props.onDownload(request);
        });
      }}
      type="button"
      variant="secondary"
    >
      {downloading ? <Spinner className="size-4" /> : null}
      {/* One text while it runs, whatever the filter does to the label meanwhile. */}
      {downloading ? m.admin_receipts_downloading() : props.label}
    </Button>
  );
}

/** Saves a paid booking's receipt as a PDF. */
export function DownloadReceiptButton(props: {
  bookingId: AdminBooking["id"];
  onDownload: OnDownloadReceipts;
}) {
  return (
    <DownloadButton
      label={m.admin_receipt_download()}
      onDownload={props.onDownload}
      request={{ bookingId: props.bookingId, kind: "pdf" }}
    />
  );
}

/** Saves the receipts of the paid ones among `bookings` as a zip with a PDF each. Says how many; disabled when none is paid. */
export function DownloadReceiptsButton(props: {
  bookings: ReadonlyArray<Pick<AdminBooking, "id" | "receiptNumber">>;
  /** The course they are all of, for the file's name; `null` for bookings across courses. */
  courseSlug: string | null;
  onDownload: OnDownloadReceipts;
}) {
  const bookingIds = props.bookings.flatMap((booking) =>
    booking.receiptNumber === null ? [] : [booking.id],
  );
  return (
    <DownloadButton
      label={
        bookingIds.length === 0
          ? m.admin_receipts_download_none()
          : bookingIds.length === 1
            ? m.admin_receipts_download_one()
            : m.admin_receipts_download({ count: bookingIds.length })
      }
      onDownload={props.onDownload}
      request={
        bookingIds.length === 0 ? null : { bookingIds, courseSlug: props.courseSlug, kind: "zip" }
      }
    />
  );
}
